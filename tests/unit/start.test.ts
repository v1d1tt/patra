import { expect, test } from 'vitest'
import { LETTER, POSTINGS, SENTENCES } from '../../src/data/start.ts'
import { check } from '../../src/lib/letter-check.ts'
import { emptyProfile } from '../../src/lib/profile.ts'
import { judge } from '../../src/lib/verdict.ts'

// A fixed day: the start page must say the same in each month.
const today = new Date('2027-01-01T00:00:00Z')
const verdictOf = (company: string, graduates: number) => {
  const posting = POSTINGS.find(one => one.company === company)
  if (!posting) throw new Error(company)
  return judge(posting.facts, { ...emptyProfile(today), graduates }, today)
}
const YEARS = [2027, 2028, 2029, 2030, 2031, 2032]

test.each(YEARS)('Quillbase takes a student of %i, with the line about the degree', year => {
  expect(verdictOf('Quillbase', year)).toEqual({
    answer: 'take',
    reasons: [
      {
        text: 'This line lets you in.',
        line: 'You are studying computer science or a related field.',
      },
    ],
  })
})

test.each(YEARS)('Tidemark takes only the batches of 2027 and 2028, not %i by mistake', year => {
  const { answer, reasons } = verdictOf('Tidemark', year)
  expect(answer).toBe(year <= 2028 ? 'take' : 'cannot')
  expect(reasons[0].line).toBe('Open to students who graduate in 2027 or 2028.')
  expect(reasons).toHaveLength(1)
})

test.each(YEARS)('Norrsken Labs says nothing about who may apply, so %i must ask', year => {
  const { answer, reasons } = verdictOf('Norrsken Labs', year)
  expect(answer).toBe('ask')
  expect(reasons).toEqual([
    {
      text: 'Ask if a student in your year may apply. It does not say.',
      line: null,
      question: `Do you take students who graduate in ${year}?`,
    },
  ])
})

test('each posting has five to seven lines, and the line that decides is one of them', () => {
  for (const posting of POSTINGS) {
    expect(posting.lines.length).toBeGreaterThanOrEqual(5)
    expect(posting.lines.length).toBeLessThanOrEqual(7)
    const { line } = verdictOf(posting.company, 2029).reasons[0]
    if (line) expect(posting.lines).toContain(line)
  }
})

test('the page marks exactly what the letter check marks', () => {
  expect(SENTENCES.map(({ mark, reason }) => [mark, reason])).toEqual([
    ['frame', undefined],
    ['anyone', 'Fits any company'],
    ['theirs', 'Only Quillbase'],
    ['anyone', 'Anyone says this'],
    ['yours', undefined],
    ['ask', undefined],
  ])
  expect(SENTENCES.map(({ text }) => text).join('\n')).toBe(LETTER.text)
})

test('the letter check says why the struck sentences do not work', () => {
  const found = check(LETTER, emptyProfile(today)).map(({ text }) => text)
  expect(found).toContain('Start with them, not with you.')
  expect(found).toContain("Cut 'innovative'. It is in every mass mail.")
  expect(found).toContain(
    'Sentence 3 could go to any company. Cut it, or make it about Quillbase.',
  )
})
