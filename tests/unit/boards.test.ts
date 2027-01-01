import { expect, test } from 'vitest'
import {
  askBoard,
  type BoardJob,
  boardJob,
  companyName,
  isShortWorkable,
} from '../../src/lib/boards.ts'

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

test('a company has the name of the list, else the words of its board with capitals', () => {
  const names = { 'interview-kickstart': 'Interview Kickstart', drivetrain: 'DriveTrain' }
  expect(companyName('Drivetrain', names)).toBe('DriveTrain')
  expect(companyName('quill-base_labs', names)).toBe('Quill Base Labs')
  expect(companyName('constructor', names)).toBe('Constructor')
})

test('Ashby and Lever give the name of the company, not the short name of the board', () => {
  const known = { lever: { 'quill-base': 'QuillBase Labs' } }
  const lever = job('https://jobs.lever.co/quill-base/9f') as BoardJob
  const answer = { id: '9f', text: 'Data Intern', hostedUrl: 'https://jobs.lever.co/quill-base/9f' }
  expect(askBoard(lever, known).posting(answer)?.company).toBe('QuillBase Labs')
  expect(askBoard(lever).posting(answer)?.company).toBe('Quill Base')

  const ashby = job('https://jobs.ashbyhq.com/quill-base/ab') as BoardJob
  const listed = {
    id: 'ab',
    title: 'Data Intern',
    jobUrl: 'https://jobs.ashbyhq.com/quill-base/ab',
  }
  expect(askBoard(ashby).posting({ jobs: [listed] })?.company).toBe('Quill Base')
})

test('a short link of Workable is known, because it does not name the company', () => {
  const short = (address: string) => isShortWorkable(new URL(address))
  expect(short('https://apply.workable.com/j/A77CD637AC')).toBe(true)
  expect(short('https://apply.workable.com/j/A77CD637AC/apply')).toBe(true)
  expect(short('https://apply.workable.com/quillbase/j/AB12CD')).toBe(false)
  expect(short('https://apply.workable.com.example.dev/j/AB12CD')).toBe(false)
})
