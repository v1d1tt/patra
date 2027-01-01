import { expect, test } from 'vitest'
import { hirers, newestThread } from '../../src/lib/hiring.ts'
import {
  bestOrg,
  fromHackerNews,
  fromIssues,
  fromReleases,
  names,
  topRepos,
} from '../../src/lib/hook.ts'

const now = Date.parse('2027-01-02T00:00:00Z')

test('a company name is a whole word in the text', () => {
  expect(names('Show HN: Quill, a faster editor', 'Quill')).toBe(true)
  expect(names('Show HN: Quillbase answers', 'Quill')).toBe(false)
  expect(names('We use C++ here', 'C++')).toBe(true)
  expect(names('anything', '')).toBe(false)
})

test('stories of Hacker News: only recent ones that name the company', () => {
  const hit = (title: string, created_at: string) => ({ title, created_at, objectID: '42' })
  const found = fromHackerNews(
    {
      hits: [
        hit('Show HN: Quill 2', '2026-12-20T10:00:00Z'),
        hit('Quill is old', '2024-01-01T00:00:00Z'),
        hit('Another thing', '2026-12-20T10:00:00Z'),
      ],
    },
    'Quill',
    null,
    now,
  )
  expect(found).toEqual([
    {
      kind: 'launch',
      fact: 'Show HN: Quill 2',
      url: 'https://news.ycombinator.com/item?id=42',
      on: '2026-12-20',
      from: 'Hacker News',
    },
  ])
})

test('a short name needs the own site of the company as proof', () => {
  const hits = [
    { title: 'Port forwarding explained', url: 'https://other.dev/a', objectID: '1' },
    { title: 'Agents in the factory', url: 'https://www.port.example/blog/b', objectID: '2' },
  ].map(hit => ({ ...hit, created_at: '2026-12-20T10:00:00Z' }))
  const facts = fromHackerNews({ hits }, 'Port', 'https://port.example', now).map(
    ({ fact }) => fact,
  )
  expect(facts).toEqual(['Agents in the factory'])
})

test('a name that is a common word needs a title that presents the company', () => {
  const at = '2026-12-20T10:00:00Z'
  const titles = [
    'Architect creates designs using cardboard',
    'The Ingenious Cardboard Bed',
    'Show HN: Cardboard castles for cats',
    'Launch HN: Cardboard (YC W26), a video editor',
    'Show HN: Cardboard \u2013 edit a video in the browser',
  ]
  const hits = titles.map((title, n) => ({ title, created_at: at, objectID: String(n) }))
  const facts = (site: string | null) =>
    fromHackerNews({ hits }, 'Cardboard', site, now).map(({ fact }) => fact)
  expect(facts('https://cardboard.example')).toEqual(titles.slice(3))
  expect(facts(null)).toEqual(titles.slice(3))
})

test('the GitHub name that fits, and the repositories that matter', () => {
  const items = [{ login: 'quill-clone' }, { login: 'Quill-Base' }]
  expect(bestOrg({ items }, 'Quillbase')).toBe('Quill-Base')
  expect(bestOrg({ items }, 'Inkwell')).toBeNull()
  expect(bestOrg({ items: [{ login: 'stackrox' }, { login: 'rox-ai' }] }, 'Rox')).toBe('rox-ai')
  expect(bestOrg({ items: [{ login: 'stackrox' }] }, 'Rox')).toBeNull()
  expect(bestOrg({ items }, '\u092a\u0924\u094d\u0930')).toBeNull()
  expect(bestOrg(null, 'Inkwell')).toBeNull()
  const repo = (name: string, stargazers_count: number, more = {}) => ({
    name,
    stargazers_count,
    ...more,
  })
  const all = [
    repo('docs', 5),
    repo('old', 900, { archived: true }),
    repo('app', 70),
    repo('copy', 800, { fork: true }),
    repo('cli', 9),
    repo('x', 1),
  ]
  expect(topRepos(all)).toEqual(['app', 'cli', 'docs'])
})

test('releases and issues of GitHub become sentences', () => {
  const release = {
    name: 'v2.1',
    html_url: 'https://github.com/q/quill/releases/2',
    published_at: '2026-12-28T00:00:00Z',
  }
  expect(fromReleases([release], 'quill', now)[0]?.fact).toBe('You released quill v2.1')
  expect(fromReleases([{ ...release, name: 'quill 2.1' }], 'quill', now)[0]?.fact).toBe(
    'You released quill 2.1',
  )
  expect(fromReleases([{ ...release, draft: true }], 'quill', now)).toEqual([])
  const issue = {
    title: 'Filter drops a row',
    html_url: 'https://github.com/q/quill/issues/7',
    created_at: '2026-12-30T00:00:00Z',
  }
  expect(fromIssues({ items: [issue] }, now)[0]).toMatchObject({
    kind: 'fix',
    fact: 'Your open issue in quill: Filter drops a row',
  })
})

test('an answer with another shape or a strange link gives nothing', () => {
  for (const answer of [null, {}, 'text', { hits: 3 }, { items: {} }]) {
    expect(fromHackerNews(answer, 'Quill', null, now)).toEqual([])
    expect(fromReleases(answer, 'quill', now)).toEqual([])
    expect(fromIssues(answer, now)).toEqual([])
    expect(hirers(answer, 1)).toEqual([])
  }
  const bad = { title: 'x', html_url: 'javascript:alert(1)', created_at: '2026-12-30T00:00:00Z' }
  expect(fromIssues({ items: [bad] }, now)).toEqual([])
})

test('the hiring thread: companies that take people from anywhere or from India', () => {
  const post = (comment_text: string, parent_id = 9) => ({ comment_text, parent_id, objectID: '5' })
  expect(
    hirers(
      {
        hits: [
          post(
            'Quill | Engineers &amp; designers | REMOTE (worldwide) | <a href="https:&#x2F;&#x2F;quill.dev">https:&#x2F;&#x2F;quill.dev</a><p>We make an editor.',
          ),
          post('Ink | Engineers | REMOTE (US only)<p>We work from anywhere in the US.'),
          post('Gum | Engineers | REMOTE (Worldwide: US / Canada / Europe)'),
          post('Tab | Engineers | Anywhere in the U.S.'),
          post('Lid | Closer | REMOTE (worldwide) | Commission only, 40% of a deal'),
          post('Box | Accounting Executive, Content Writer | Mumbai, India'),
          post('Jar | Sales lead, Software Engineer | REMOTE (US or anywhere)'),
          post('Nib | Backend | Bengaluru, India'),
          post('Pen | Student engineer (part-time) | REMOTE (anywhere)'),
          post('I think remote work from anywhere is good'),
          post('Reply | to | a post, REMOTE worldwide', 5),
        ],
      },
      9,
    ).map(({ company, line, forStudents }) => [company, line, forStudents]),
  ).toEqual([
    ['Pen', 'Pen | Student engineer (part-time) | REMOTE (anywhere)', true],
    ['Quill', 'Quill | Engineers & designers | REMOTE (worldwide) | https://quill.dev', false],
    ['Jar', 'Jar | Sales lead, Software Engineer | REMOTE (US or anywhere)', false],
    ['Nib', 'Nib | Backend | Bengaluru, India', false],
  ])
})

test('the newest hiring thread, not the one for people who look for work', () => {
  const hits = [
    { title: 'Ask HN: Who wants to be hired? (January 2027)', objectID: '3' },
    { title: 'Ask HN: Who is hiring? (January 2027)', objectID: '2' },
    { title: 'Ask HN: Who is hiring? (December 2026)', objectID: '1' },
  ]
  expect(newestThread({ hits })).toEqual({ id: 2, title: 'Who is hiring? (January 2027)' })
  expect(newestThread({})).toBeNull()
})
