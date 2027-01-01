import { expect, test } from 'vitest'
import { workOf } from '../../src/lib/work.ts'

test.each([
  ['Machine Learning Engineer - Internship', ['ai']],
  ['Generative AI Software Intern', ['ai', 'software']],
  ['QA Testing Intern', ['software']],
  ['Trainee Security Analyst', ['security']],
  ['Data Analyst Intern', ['data']],
  ['Talent Operations Intern', []],
  ['SEO and Marketing Intern', []],
  ['Main Office Assistant', []],
])('%s', (title, work) => {
  expect(workOf(title)).toEqual(work)
})
