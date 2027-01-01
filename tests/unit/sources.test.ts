import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  ashbyPosting,
  greenhousePosting,
  leverPosting,
  workablePosting,
} from '../../src/lib/boards.ts'
import { ashby, ashbyJobs, isAshbyIntern } from '../../src/server/sources/ashby.ts'
import { getText, Refused } from '../../src/server/sources/get.ts'
import {
  greenhouse,
  greenhouseJobs,
  isGreenhouseIntern,
} from '../../src/server/sources/greenhouse.ts'
import { himalayas } from '../../src/server/sources/himalayas.ts'
import { isLeverIntern, leverJobs } from '../../src/server/sources/lever.ts'
import {
  dougal,
  dreamwork,
  iitian,
  listSource,
  mayReach,
  type Row,
  zshah,
} from '../../src/server/sources/lists.ts'
import { fromJobPage, isJobPage, readLink } from '../../src/server/sources/pages.ts'
import type { RawPosting, Source } from '../../src/server/sources/source.ts'
import { isWorkableIntern, workableJobs } from '../../src/server/sources/workable.ts'
import * as fake from '../fixtures/sources.ts'

const signal = AbortSignal.timeout(20_000)
const asked: string[] = []

/** What each address answers, as `/<host><path>`. A number is a status without a body. */
let answers: Record<string, unknown> = {}

beforeEach(() => {
  asked.length = 0
  answers = {}
  // With this setting there is one stand-in for all hosts, and no pause between requests.
  vi.stubEnv('FAKE_SOURCES', 'http://stand-in')
  vi.stubGlobal('fetch', async (address: string) => {
    const path = new URL(address).pathname
    asked.push(path)
    const answer = answers[path] ?? 404
    if (typeof answer === 'number') return new Response(null, { status: answer })
    return new Response(typeof answer === 'string' ? answer : JSON.stringify(answer))
  })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  // A board that was read is kept for two minutes. Each test starts after that.
  vi.setSystemTime(Date.now() + ++run * 600_000)
})
let run = 0
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

async function readAll(source: Source, keep: string[] = []) {
  const postings: RawPosting[] = []
  for await (const part of source.read(signal, start => keep.push(start))) postings.push(...part)
  return postings
}

test('ashby: listed internships, with text, all places and the date', async () => {
  answers['/api.ashbyhq.com/posting-api/job-board/example'] = fake.ashbyBoard
  const jobs = await ashbyJobs('example', signal)
  expect(jobs.filter(isAshbyIntern).map(({ id }) => id)).toEqual(['aaaa-1111'])
  const [job] = jobs
  expect(job && ashbyPosting(job, 'example', 'Example')).toMatchObject({
    key: 'example/aaaa-1111',
    url: 'https://jobs.ashbyhq.com/example/aaaa-1111',
    lines: ['You are currently enrolled in a degree.', expect.stringMatching(/^Open to students/)],
    place: { value: { mode: 'hybrid', countries: ['India'] } },
    postedOn: '2026-12-20',
  })
})

test('greenhouse: the text comes as escaped HTML', async () => {
  answers['/boards-api.greenhouse.io/v1/boards/example/jobs'] = fake.greenhouseBoard
  const jobs = await greenhouseJobs('example', signal)
  expect(jobs.filter(isGreenhouseIntern).map(({ id }) => id)).toEqual([4001])
  const [job] = jobs
  expect(job && greenhousePosting(job, 'example', 'Example')).toMatchObject({
    key: 'example/4001',
    lines: ['You are currently enrolled in a degree.', 'You know R&D work.'],
    place: { value: { mode: 'remote', countries: ['India'] }, line: 'Remote - India' },
    postedOn: '2026-12-11',
    closesOn: null,
  })
})

test('lever: an internship by commitment, with the parts in the order of the page', async () => {
  answers['/api.lever.co/v0/postings/example'] = fake.leverBoard
  const [job] = await leverJobs('example', signal)
  expect(job && isLeverIntern(job)).toBe(true)
  expect(job && leverPosting(job, 'example', 'Example')).toMatchObject({
    key: 'example/dddd-4444',
    lines: [
      'We protect shops.',
      'Who may apply',
      'You are currently enrolled in a degree.',
      'We pay a stipend.',
    ],
    place: { value: { mode: 'on site', countries: ['India'] } },
    postedOn: '2026-12-01',
  })
})

test('workable: remote and the country of the office', async () => {
  answers['/apply.workable.com/api/v1/widget/accounts/example'] = fake.workableBoard
  const [job] = await workableJobs('example', signal)
  expect(job && isWorkableIntern(job)).toBe(true)
  expect(job && workablePosting(job, 'example', 'Example')).toMatchObject({
    key: 'example/A1B2C3',
    lines: ['You are currently enrolled in a degree.'],
    place: { value: { mode: 'remote', countries: ['India'] } },
    postedOn: '2026-12-05',
  })
})

test('a board that fails keeps its openings, and a board that is gone does not', async () => {
  answers['/boards-api.greenhouse.io/v1/boards/figma/jobs'] = fake.greenhouseBoard
  answers['/boards-api.greenhouse.io/v1/boards/agoda/jobs'] = 403
  const keep: string[] = []
  const postings = await readAll(greenhouse, keep)
  expect(postings.map(({ key, company }) => [key, company])).toEqual([['figma/4001', 'Figma']])
  expect(keep).toEqual(['agoda/'])
})

test('a system where no board answers has failed', async () => {
  await expect(readAll(ashby)).rejects.toThrow('no board answered')
})

const row = (more: Partial<Row>): Row => ({
  title: 'Software Intern',
  company: 'Example',
  url: 'https://careers.example.com/1',
  places: ['Berlin, Germany'],
  postedOn: null,
  ...more,
})

test.each<[string, boolean, Partial<Row>]>([
  ['in India', true, { places: ['Pune'] }],
  ['remote for the world', true, { places: ['Worldwide'], mode: 'remote' }],
  ['abroad with help for the permit', true, { visa: true }],
  ['abroad', false, {}],
  ['remote for another country', false, { places: ['Remote (US)'] }],
  ['no place', false, { places: [] }],
  ['not a tech internship', false, { places: ['Pune'], title: 'Sales Intern' }],
  ['on ycombinator.com', false, { places: ['Pune'], url: 'https://www.ycombinator.com/jobs/1' }],
])('a row %s: %s', (_, reach, more) => {
  expect(mayReach(row(more))).toBe(reach)
})

test('each list gives its rows in one shape', () => {
  expect(dreamwork.rows(fake.dreamworkFile)[0]).toMatchObject({
    title: 'Data Engineering Intern',
    places: ['India'],
    country: 'IN',
    mode: 'remote',
    postedOn: '2026-12-11',
  })
  expect(iitian.rows(fake.iitianFile)).toEqual([
    expect.objectContaining({
      title: 'Machine Learning Intern',
      places: ['Gurugram'],
      closesOn: '2099-03-01',
    }),
  ])
  expect(dougal.rows(fake.dougalFile).map(({ visa }) => visa)).toEqual([true, false])
  expect(zshah.rows(fake.zshahFile)).toEqual([
    expect.objectContaining({ title: 'AI Research Intern', visa: false, postedOn: '2026-12-29' }),
  ])
})

test('a strange row is left out, and the rest is read', () => {
  const rows = iitian.rows([{ role: 7 }, { ...fake.iitianFile[0], url: 'javascript:alert(1)' }])
  expect(rows).toEqual([])
  expect(iitian.rows([null, ...fake.iitianFile])).toHaveLength(1)
})

const DREAM =
  '/raw.githubusercontent.com/dreamworkhq/Open-Tech-Internships-2027/main/data/international-listings.json'
const DREAM_US = DREAM.replace('international-', '')
const pagePath = `/${new URL(fake.PAGE).host}${new URL(fake.PAGE).pathname}`

test('a list reads the text behind a board link, and keeps a row that it cannot read', async () => {
  answers[DREAM] = fake.dreamworkFile
  answers[DREAM_US] = { listings: [] }
  answers['/boards-api.greenhouse.io/v1/boards/example/jobs'] = fake.greenhouseBoard
  const [board, other, ...rest] = await readAll(listSource(dreamwork))
  expect(rest).toEqual([])
  expect(board).toMatchObject({
    key: 'greenhouse.io/example/jobs/4001',
    lines: ['You are currently enrolled in a degree.', 'You know R&D work.'],
  })
  expect(other).toMatchObject({
    url: 'https://careers.example.com/jobs/77',
    lines: [],
    place: { value: { countries: ['India'] }, line: 'Hyderabad' },
    postedOn: '2026-12-12',
  })
  // A host that is not on the list is never asked.
  expect(asked.filter(path => path.startsWith('/careers.'))).toEqual([])
})

test('a list reads a job page, and drops a row that the company took down', async () => {
  const file = '/raw.githubusercontent.com/iitian-vibes/India-Tech-Internships/main/data/desk.json'
  answers[file] = fake.iitianFile
  answers[pagePath] = fake.jobPage()
  const [posting] = await readAll(listSource(iitian))
  expect(posting).toMatchObject({
    title: 'Machine Learning Intern',
    // Plain text: a list mark starts a new line.
    lines: [
      'About us. You are currently enrolled in a degree. What you need',
      'Python',
      'Curiosity',
    ],
    place: { value: { countries: ['India'] } },
    // The page knows more than the list.
    closesOn: '2099-01-08',
    postedOn: '2026-12-25',
  })
  vi.setSystemTime(Date.now() + 600_000)
  delete answers[pagePath]
  expect(await readAll(listSource(iitian))).toEqual([])
})

test('a list without rows has failed, and a list that does not answer too', async () => {
  answers[DREAM] = { listings: [] }
  answers[DREAM_US] = { listings: [] }
  await expect(readAll(listSource(dreamwork))).rejects.toThrow('the list has no rows')
  delete answers[DREAM]
  await expect(readAll(listSource(dreamwork))).rejects.toThrow(Refused)
})

test.each([
  ['https://jll.wd1.myworkdayjobs.com/jllcareers/job/x', true],
  ['https://careers.qualcomm.com/careers/job/1', true],
  ['http://careers.qualcomm.com/careers/job/1', false],
  ['https://careers.qualcomm.com/other/1', false],
  ['https://careers.qualcomm.com:8443/careers/job/1', false],
  ['https://user@careers.qualcomm.com/careers/job/1', false],
  ['https://careers.qualcomm.com.evil.example/careers/job/1', false],
  ['https://careers.qualcomm.com/careers/job/../../admin', false],
  ['https://jll.wd1.myworkdayjobs.com/othercompany/job/x', false],
  ['https://127.0.0.1/careers/job/1', false],
])('may Patra read %s: %s', (address, may) => {
  expect(isJobPage(new URL(address))).toBe(may)
})

test('a job page: HTML text, and remote for the countries that it names', () => {
  const html = fake.jobPage({
    description: '<p>First.</p><ul><li>Second.</li></ul>',
    jobLocationType: 'TELECOMMUTE',
    applicantLocationRequirements: { '@type': 'Country', name: 'India' },
    jobLocation: undefined,
  })
  expect(fromJobPage(html)).toMatchObject({
    lines: ['First.', 'Second.'],
    place: { value: { mode: 'remote', countries: ['India'] } },
  })
})

test('a job page: on-site in the text wins over remote in the block', () => {
  const html = fake.jobPage({
    description: 'Location: On-site, Gurugram',
    jobLocationType: 'TELECOMMUTE',
    applicantLocationRequirements: { '@type': 'Country', name: 'India' },
  })
  expect(fromJobPage(html)).toMatchObject({
    place: { value: { mode: 'on site', countries: ['India'] } },
  })
})

test('one link that a list writes in two ways is one opening', async () => {
  const [first] = fake.dreamworkFile.listings.slice(1)
  answers[DREAM] = {
    listings: [
      first,
      { ...first, url: `${first?.url.toUpperCase()}?utm_source=x`.replace('HTTPS', 'https') },
    ],
  }
  answers[DREAM_US] = { listings: [] }
  expect(await readAll(listSource(dreamwork))).toHaveLength(1)
})

test('a job page without a good block gives nothing, and a closed one says so', () => {
  expect(fromJobPage('<script type="application/ld+json">{"@type":</script>')).toBeNull()
  expect(fromJobPage('<script>var job = { "@type": "JobPosting" }</script>')).toBeNull()
  expect(fromJobPage('<script>x = { postingAvailable: false }</script>')).toBe('gone')
})

test('a redirect to another host is not followed', async () => {
  vi.stubGlobal('fetch', async (address: string) => {
    asked.push(new URL(address).pathname)
    return new Response(null, {
      status: 302,
      headers: { location: 'https://careers.example.com/steal' },
    })
  })
  expect(await readLink(fake.PAGE, signal)).toBeNull()
  expect(asked).toEqual([pagePath])
})

test('a link that is not https, or not on the list, is not asked', async () => {
  expect(await readLink('http://jobs.lever.co/example/dddd-4444', signal)).toBeNull()
  expect(await readLink('https://careers.example.com/1', signal)).toBeNull()
  expect(await readLink('not a link', signal)).toBeNull()
  expect(asked).toEqual([])
})

test('a request names the tool, takes no more than its limit, and says a refusal', async () => {
  vi.unstubAllEnvs()
  vi.stubEnv('FAKE_SOURCES', '')
  const sent = vi.fn(async () => new Response('x'.repeat(100)))
  vi.stubGlobal('fetch', sent)
  expect(await getText('https://one.example.com/a', signal)).toHaveLength(100)
  expect(sent).toHaveBeenCalledWith(
    'https://one.example.com/a',
    expect.objectContaining({
      redirect: 'manual',
      headers: expect.objectContaining({ 'user-agent': 'internship-reader/1.0' }),
    }),
  )
  await expect(getText('https://two.example.com/a', signal, { limit: 99 })).rejects.toThrow(
    'sent too much',
  )
  await expect(getText('http://three.example.com/a', signal)).rejects.toThrow('not on the list')
  vi.stubGlobal('fetch', async () => new Response(null, { status: 403 }))
  await expect(getText('https://four.example.com/a', signal)).rejects.toThrow(Refused)
})

test('two requests to one host have a pause between them', async () => {
  vi.stubEnv('FAKE_SOURCES', '')
  const times: number[] = []
  vi.stubGlobal('fetch', async () => {
    times.push(performance.now())
    return new Response('{}')
  })
  await Promise.all(['a', 'b'].map(name => getText(`https://slow.example.com/${name}`, signal)))
  expect((times[1] ?? 0) - (times[0] ?? 0)).toBeGreaterThan(900)
})

test('himalayas: India and the world, and no work paid by the task', async () => {
  const job = (title: string, id: string) => ({
    title,
    companyName: 'Example',
    companySlug: 'example',
    employmentType: 'Intern',
    locationRestrictions: [],
    description: '<p>Text.</p>',
    pubDate: 1_798_000_000,
    applicationLink: `https://himalayas.app/jobs/${id}`,
    guid: `https://himalayas.app/jobs/${id}`,
  })
  const searches: string[] = []
  vi.stubGlobal('fetch', async (address: string) => {
    const query = new URL(address).searchParams
    const world = query.has('worldwide')
    searches.push(world ? 'world' : `${query.get('country')}`)
    const jobs = world
      ? [job('Software Intern', '1'), job('Data Intern', '5')]
      : [
          job('Software Intern', '1'),
          job('AI Trainer for Code', '2'),
          job('Coding Expert (AI)', '3'),
          job('Data Annotation Intern', '4'),
          { title: 'no shape' },
        ]
    return new Response(JSON.stringify({ totalCount: jobs.length, jobs }))
  })
  const postings = await readAll(himalayas)
  expect(postings.map(({ title }) => title)).toEqual(['Software Intern', 'Data Intern'])
  expect(searches).toEqual(['India', 'world'])
})
