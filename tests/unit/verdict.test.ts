import { expect, test } from 'vitest'
import type { Facts, Place } from '../../src/lib/opening.ts'
import { emptyProfile, type Profile } from '../../src/lib/profile.ts'
import { judge, studyYear } from '../../src/lib/verdict.ts'

const today = new Date('2027-01-01T12:00:00Z')
const student: Profile = { ...emptyProfile(today), graduates: 2029 }

const place = (mode: Place['mode'], ...countries: string[]) => ({
  value: { mode, countries, cities: [] },
  line: `${mode}: ${countries.join(', ') || 'the world'}`,
})
const open: Facts = {
  place: place('remote', 'India'),
  students: { value: true, line: 'Open to current students.' },
}
const answer = (facts: Facts, profile = student) => {
  const { answer, reasons } = judge(facts, profile, today)
  return [answer, reasons[0].line ?? reasons[0].text]
}

test('a line lets the student in', () => {
  expect(answer(open)).toEqual(['take', 'Open to current students.'])
  expect(answer({ ...open, place: place('remote') })).toEqual(['take', 'Open to current students.'])
  const batch = { value: [2027, 2029] as [number, number], line: 'Batch 2027 to 2029' }
  expect(answer({ ...open, batch })).toEqual(['take', 'Batch 2027 to 2029'])
})

test('a posting that Patra did not read is not said to leave things out', () => {
  const { answer, reasons } = judge({ place: open.place }, student, today, false)
  expect([answer, reasons[0].text]).toEqual([
    'ask',
    'Patra has only the title and the place. Look in the posting for who may apply.',
  ])
  const texts = judge({}, student, today, false).reasons.map(({ text }) => text)
  expect(texts.join(' ')).not.toContain('It does not say')
  expect(texts).toContain('Look in the posting for where it is.')
})

test('no line about who may apply means ask first', () => {
  expect(answer({ place: open.place })).toEqual([
    'ask',
    'Ask if a student in your year may apply. It does not say.',
  ])
})

test.each<[string, Facts]>([
  ['not open to India', { place: place('remote', 'United States') }],
  ['another batch', { batch: { value: [2027, 2027], line: 'not open to India' } }],
  ['another year', { year: { value: [3, 4], line: 'not open to India' } }],
  ['a finished degree', { students: { value: false, line: 'not open to India' } }],
  ['a higher degree', { degree: { value: 'phd', line: 'not open to India' } }],
  ['two years of work', { experience: { value: 2, line: 'not open to India' } }],
])('a fact stops the student: %s', (_name, facts) => {
  const verdict = judge({ ...open, ...facts }, student, today)
  expect(verdict.answer).toBe('cannot')
  expect(verdict.reasons[0].line).toBe(Object.values(facts)[0]?.line)
})

test('work abroad on site depends on the permit and on the plan for the break', () => {
  const berlin = { ...open, place: place('on site', 'Germany') }
  const needed = { value: 'needed' as const, line: 'You must have the right to work in the EU.' }
  const helped = { value: 'helped' as const, line: 'We sponsor visas.' }
  expect(answer(berlin)).toEqual(['ask', 'on site: Germany'])
  expect(answer({ ...berlin, permit: helped })[0]).toBe('take')
  expect(answer({ ...berlin, permit: needed })).toEqual(['cannot', needed.line])
  expect(answer({ ...berlin, permit: helped }, { ...student, breakPlace: 'home' })[0]).toBe(
    'cannot',
  )
  expect(answer({ ...berlin, permit: helped }, { ...student, breakPlace: 'remote' })[0]).toBe(
    'cannot',
  )
})

test('time that does not fit is a question, not a stop', () => {
  const sixMonths = { value: [6, 6] as [number, number], line: '6 months' }
  const fullTime = { value: [40, 40] as [number, number], line: '40 hours a week' }
  expect(answer({ ...open, place: place('on site', 'India'), months: sixMonths })).toEqual([
    'ask',
    '6 months',
  ])
  expect(answer({ ...open, months: sixMonths })[0]).toBe('take')
  expect(answer({ ...open, hours: fullTime })).toEqual(['ask', '40 hours a week'])
  const inMay = { value: '2027-05', line: 'Starts in May 2027' }
  expect(answer({ ...open, hours: fullTime, starts: inMay })[0]).toBe('take')
  const thirty = { value: [30, 30] as [number, number], line: '30 hours a week' }
  expect(answer({ ...open, hours: thirty })).toEqual(['ask', '30 hours a week'])
})

test('without a graduation year, a batch line is a question', () => {
  const batch = { value: [2027, 2027] as [number, number], line: 'Batch 2027' }
  expect(answer({ ...open, batch }, { ...student, graduates: null })).toEqual(['ask', 'Batch 2027'])
})

test('a year of study that fits only at the start is a question', () => {
  const year = { value: [3, 3] as [number, number], line: 'For 3rd year students.' }
  const verdict = (starts: string) =>
    judge(
      { ...open, year, starts: { value: starts, line: 'It starts then.' } },
      student,
      new Date('2027-01-02'),
    )
  const [reason] = verdict('2027-09').reasons
  expect(verdict('2027-09').answer).toBe('ask')
  expect(reason?.line).toBe(year.line)
  // In May the Student is still in the second year.
  expect(verdict('2027-05').answer).toBe('cannot')
})

test('the study year changes in August', () => {
  expect(studyYear(2029, new Date('2026-07-31'))).toBe(1)
  expect(studyYear(2029, new Date('2026-08-01'))).toBe(2)
  expect(studyYear(2029, today)).toBe(2)
})

// 'Rising senior' is the year that starts after the summer, so it is one more than today.
test.each<[line: string, graduates: number, answer: string]>([
  ['We welcome rising seniors.', 2027, 'cannot'],
  ['We welcome rising seniors.', 2028, 'take'],
  ['We welcome rising seniors.', 2029, 'cannot'],
  ['For students entering their final year.', 2028, 'take'],
  ['An upcoming junior or senior.', 2029, 'take'],
  ['Final year students only.', 2027, 'take'],
  ['Final year students only.', 2028, 'cannot'],
])('%s A student of %i: %s', (line, graduates, expected) => {
  const value: [number, number] = line.includes('junior') ? [3, 4] : [4, 4]
  const facts = { ...open, year: { value, line } }
  expect(judge(facts, { ...student, graduates }, today).answer).toBe(expected)
})
