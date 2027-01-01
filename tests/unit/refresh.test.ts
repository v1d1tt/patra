import { beforeEach, expect, test, vi } from 'vitest'
import { type Db, openLocal } from '../../src/server/db.ts'
import { sharedList } from '../../src/server/openings.ts'
import { refresh, type Step } from '../../src/server/refresh.ts'
import type { RawPosting, Source } from '../../src/server/sources/source.ts'

let db: Db
beforeEach(async () => {
  db = await openLocal('memory://')
})

const posting = (key: string, more: Partial<RawPosting> = {}): RawPosting => ({
  key,
  title: 'Software Engineering Intern',
  company: 'Example Labs',
  companyUrl: null,
  url: `https://example.com/${key}`,
  lines: ['You are currently enrolled in a degree.'],
  postedOn: '2026-12-20',
  closesOn: null,
  ...more,
})
const source = (read: () => RawPosting[]): Source => ({
  id: 'example',
  name: 'Example',
  home: 'https://example.com',
  async *read() {
    yield read()
  },
})
async function run(...sources: Source[]) {
  const steps: Step[] = []
  await refresh(db, sources, step => steps.push(step))
  return steps.at(-1)
}
const later = (interval: string) =>
  db.query(`update refreshes set tried_at = tried_at - $1::interval`, [interval])
const ids = async (...sources: Source[]) =>
  (await sharedList(db, sources)).openings.map(({ id }) => id)

test('a refresh saves the tech openings with their facts', async () => {
  const one = source(() => [posting('a'), posting('b', { title: 'Sales Intern' })])
  expect(await run(one)).toEqual({ source: 'example', state: 'done', open: 2, fresh: 1 })
  const { openings, sources } = await sharedList(db, [one])
  expect(openings).toMatchObject([
    { id: 'example:a', work: ['software'], facts: { students: { value: true } } },
  ])
  expect(openings[0]).not.toHaveProperty('lines')
  expect(sources[0]?.readAt).toMatch(/^20\d\d-.*Z$/)
})

test('the source rests for four hours, and only one caller reads it', async () => {
  const read = vi.fn(() => [posting('a')])
  const one = source(read)
  await Promise.all([run(one), run(one), run(one)])
  expect(read).toHaveBeenCalledTimes(1)
  await later('3 hours 59 minutes')
  expect(await run(one)).toEqual({ source: 'example', state: 'rests' })
  await later('2 minutes')
  expect(await run(one)).toMatchObject({ state: 'done', fresh: 0 })
})

test('the list says when a read runs', async () => {
  let duringRead: boolean | undefined
  const one: Source = {
    ...source(() => []),
    async *read() {
      duringRead = (await sharedList(db, [one])).sources[0]?.reading
      yield [posting('a')]
    },
  }
  await run(one)
  expect(duringRead).toBe(true)
  expect((await sharedList(db, [one])).sources[0]?.reading).toBe(false)
})

test('an opening that the source no longer has leaves the list', async () => {
  let now = [posting('a'), posting('b')]
  const one = source(() => now)
  await run(one)
  now = [posting('b')]
  await later('5 hours')
  await run(one)
  expect(await ids(one)).toEqual(['example:b'])
  now = [posting('a'), posting('b')]
  await later('5 hours')
  await run(one)
  expect(await ids(one)).toEqual(['example:a', 'example:b'])
})

test('a broken or empty read keeps the old openings and allows a new try after 10 minutes', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  let now: () => RawPosting[] = () => [posting('a')]
  const one = source(() => now())
  await run(one)
  await later('5 hours')
  now = () => []
  expect(await run(one)).toEqual({ source: 'example', state: 'failed' })
  expect(await ids(one)).toEqual(['example:a'])
  expect(await run(one)).toEqual({ source: 'example', state: 'rests' })
  now = () => {
    throw new Error('down')
  }
  await later('11 minutes')
  expect(await run(one)).toEqual({ source: 'example', state: 'failed' })
})

test('openings that a source could not read stay, and the others still leave', async () => {
  let now = [posting('one/a'), posting('two/b'), posting('two/c')]
  let broken = false
  const one: Source = {
    ...source(() => []),
    async *read(_, keep) {
      if (broken) keep('one/')
      yield now
    },
  }
  await run(one)
  broken = true
  now = [posting('two/b')]
  await later('5 hours')
  await run(one)
  expect(await ids(one)).toEqual(['example:one/a', 'example:two/b'])
})

test('a posting without lines is one that Patra has not read', async () => {
  const one = source(() => [posting('a'), posting('b', { lines: [] })])
  await run(one)
  const { openings } = await sharedList(db, [one])
  expect(openings.map(({ id, read }) => [id, read])).toEqual([
    ['example:a', true],
    ['example:b', false],
  ])
})

test('one broken source does not stop another one', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const bad = { ...source(() => []), id: 'bad' }
  const good = source(() => [posting('a')])
  await run(bad, good)
  expect(await ids(bad, good)).toEqual(['example:a'])
})

test('closed openings and openings that nobody checked for a month are not shown', async () => {
  const one = source(() => [posting('a', { closesOn: '2020-01-01' }), posting('b')])
  await run(one)
  expect(await ids(one)).toEqual(['example:b'])
  await db.query(`update postings set last_seen = now() - interval '31 days'`)
  expect(await ids(one)).toEqual([])
})

test('a posting whose page could not be read keeps its lines, its Facts and its last day', async () => {
  const good = posting('a', { lines: ['Only for the 2027 batch.'], closesOn: '2099-03-01' })
  await run(source(() => [good]))
  const before = (await sharedList(db, [])).openings[0]
  expect(before?.facts.batch?.value).toEqual([2027, 2027])
  await later('5 hours')
  await run(source(() => [posting('a', { lines: [], title: 'Software Intern' })]))
  const after = (await sharedList(db, [])).openings[0]
  expect(after).toMatchObject({ title: 'Software Intern', facts: before?.facts, read: true })
  expect(after?.closesOn).toBe('2099-03-01')
})

test.each([
  ['a NUL', { lines: ['You are a student\u0000.'] }],
  ['half of an emoji', { lines: ['You are a student \ud83d'], company: 'Labs \ud83d' }],
  ['a year of five digits', { postedOn: '+055000-01', closesOn: 'soon' }],
  ['a title that no person writes', { title: `Software Intern ${'x, '.repeat(200)}` }],
])('one posting with %s does not stop its source', async (_, bad) => {
  expect(await run(source(() => [posting('a'), posting('b', bad)]))).toMatchObject({
    state: 'done',
  })
  expect(await ids()).toContain('example:a')
})

test('a posting that is gone for 60 days is deleted', async () => {
  await run(source(() => [posting('a'), posting('b')]))
  await db.query(`update postings set gone_at = now() - interval '61 days' where id = 'example:a'`)
  await db.query(`update postings set gone_at = now() - interval '59 days' where id = 'example:b'`)
  await refresh(db, [], () => {})
  expect(await db.query('select id from postings')).toEqual([{ id: 'example:b' }])
})
