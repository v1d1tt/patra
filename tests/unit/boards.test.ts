import { expect, test } from 'vitest'
import { askBoard, boardJob } from '../../src/lib/boards.ts'

const job = (address: string) => boardJob(new URL(address))

test('a link to one job names its board, company and id', () => {
  expect(job('https://jobs.ashbyhq.com/quill%20base/ab-12/application')).toEqual({
    board: 'ashby',
    token: 'quill base',
    id: 'ab-12',
  })
  expect(job('https://job-boards.eu.greenhouse.io/quillbase/jobs/4411?gh_src=x')).toEqual({
    board: 'greenhouse',
    token: 'quillbase',
    id: '4411',
  })
  expect(job('https://jobs.lever.co/quillbase/9f-1c/apply')?.board).toBe('lever')
  expect(job('https://apply.workable.com/quillbase/j/AB12CD/')?.board).toBe('workable')
})

test('another link is not a job of a board', () => {
  expect(job('https://jobs.lever.co/quillbase')).toBeNull()
  expect(job('https://jobs.lever.co.example.dev/quillbase/9f')).toBeNull()
  expect(job('https://example.dev/jobs.ashbyhq.com/quillbase/9f')).toBeNull()
})

const ask = (address: string) => askBoard(job(address) as NonNullable<ReturnType<typeof job>>)

test('Greenhouse and Lever are asked for the one job only', () => {
  const greenhouse = ask('https://boards.greenhouse.io/quillbase/jobs/4411')
  expect(greenhouse.address).toBe('https://boards-api.greenhouse.io/v1/boards/quillbase/jobs/4411')
  const posting = greenhouse.posting({
    id: 4411,
    title: 'Software Intern',
    company_name: 'Quillbase Labs',
    location: { name: 'Bengaluru, India' },
    absolute_url: 'https://boards.greenhouse.io/quillbase/jobs/4411',
    content: '&lt;p&gt;Open to students.&lt;/p&gt;',
  })
  expect(posting?.company).toBe('Quillbase Labs')
  expect(posting?.lines).toEqual(['Open to students.'])

  const lever = ask('https://jobs.lever.co/quillbase/9f-1c')
  expect(lever.address).toBe('https://api.lever.co/v0/postings/quillbase/9f-1c')
})

test('a job that is not in the list of a company is gone', () => {
  const ashby = ask('https://jobs.ashbyhq.com/quillbase/ab-12')
  expect(ashby.posting({ jobs: [] })).toBeNull()
  const workable = ask('https://apply.workable.com/quillbase/j/AB12CD')
  expect(workable.posting({ name: 'Quillbase', jobs: [] })).toBeNull()
})

test('an answer in a wrong form is an error, not an empty posting', () => {
  expect(() => ask('https://jobs.lever.co/quillbase/9f').posting({ ok: false })).toThrow()
})
