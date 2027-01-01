import { expect, test } from 'vitest'
import type { ListedOpening } from '../../src/lib/opening.ts'
import { oneOfEach, openingAt } from '../../src/lib/same.ts'

const opening = (id: string, source: string, more: Partial<ListedOpening> = {}): ListedOpening => ({
  id,
  source,
  title: 'Software Engineering Intern',
  company: 'Example Labs',
  companyUrl: null,
  url: `https://example.com/${id}`,
  work: ['software'],
  postedOn: null,
  closesOn: null,
  facts: {},
  read: true,
  ...more,
})
const ids = (...openings: ListedOpening[]) => oneOfEach(openings).map(({ id }) => id)
const at = (...countries: string[]) => ({
  facts: { place: { value: { mode: 'on site' as const, countries, cities: [] }, line: 'x' } },
})

test('the same link is one Opening, also with tracking words and another board address', () => {
  expect(
    ids(
      opening('a', 'greenhouse', { url: 'https://job-boards.greenhouse.io/x/jobs/1' }),
      opening('b', 'dougal', {
        title: 'Another name',
        url: 'https://boards.greenhouse.io/x/jobs/1?utm_source=list&gh_src=abc',
      }),
      opening('c', 'lever', { title: 'Backend Intern', url: 'https://jobs.lever.co/y/2' }),
      opening('d', 'zshah', { title: 'Third name', url: 'https://jobs.lever.co/y/2/apply/' }),
    ),
  ).toEqual(['a', 'c'])
})

test('a word of the link that names the job is not a tracking word', () => {
  expect(
    ids(
      opening('a', 'dougal', { title: 'One', url: 'https://example.com/careers?gh_jid=1' }),
      opening('b', 'zshah', { title: 'Two', url: 'https://example.com/careers?gh_jid=2' }),
    ),
  ).toEqual(['a', 'b'])
})

test('company and title are compared without case, suffixes, punctuation and season', () => {
  expect(
    ids(
      opening('a', 'greenhouse', { company: 'Example Labs, Inc.', title: 'Software Intern' }),
      opening('b', 'dougal', {
        company: 'EXAMPLE LABS PVT LTD',
        title: 'Software Internship - Summer 2027',
      }),
      opening('c', 'iitian', { company: 'Example Labs India', title: '2027 Software Intern' }),
    ),
  ).toEqual(['a'])
})

test('two openings of one Source stay two, and so do two countries', () => {
  expect(ids(opening('a', 'greenhouse'), opening('b', 'greenhouse'))).toEqual(['a', 'b'])
  expect(
    ids(opening('a', 'greenhouse', at('India')), opening('b', 'dougal', at('United States'))),
  ).toEqual(['a', 'b'])
  expect(
    ids(
      opening('a', 'greenhouse', at('India', 'Germany')),
      opening('b', 'dougal', at('India')),
      opening('c', 'zshah'),
    ),
  ).toEqual(['a'])
})

test('the one with the full text wins, then the company page, then Himalayas, then a list', () => {
  const unread = { read: false }
  expect(ids(opening('list', 'dougal'), opening('board', 'ashby', unread))).toEqual(['list'])
  expect(ids(opening('himalayas', 'himalayas'), opening('board', 'workable'))).toEqual(['board'])
  expect(ids(opening('list', 'dreamwork'), opening('himalayas', 'himalayas'))).toEqual([
    'himalayas',
  ])
})

test('the order of the list stays', () => {
  const other = { company: 'Other', title: 'Data Intern' }
  expect(
    ids(opening('list', 'dougal'), opening('other', 'dougal', other), opening('board', 'ashby')),
  ).toEqual(['other', 'board'])
})

test('a link of the Student finds its Opening, also with tracking words and /apply', () => {
  const list = [
    opening('a', 'workable', { url: 'https://apply.workable.com/j/AB12CD' }),
    opening('b', 'lever', { url: 'https://jobs.lever.co/quillbase/9f' }),
  ]
  expect(openingAt(list, 'https://apply.workable.com/j/AB12CD/')?.id).toBe('a')
  expect(openingAt(list, 'https://jobs.lever.co/quillbase/9f/apply?lever-source=x')?.id).toBe('b')
  expect(openingAt(list, 'https://jobs.lever.co/quillbase/9e')).toBeUndefined()
})
