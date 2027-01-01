import { expect, test } from 'vitest'
import type { Facts } from '../../src/lib/opening.ts'
import { emptyProfile, type Profile } from '../../src/lib/profile.ts'
import { judgeProgram, type Program, when } from '../../src/lib/program.ts'

const program = (part: Partial<Program> = {}): Program => ({
  id: 'invented',
  name: 'Invented Summer',
  organiser: 'Quillbase',
  kind: 'open source',
  url: 'https://example.com/summer',
  checkedOn: '2027-01-01',
  read: true,
  opens: null,
  closes: null,
  usual: null,
  anyTime: false,
  pay: null,
  place: null,
  length: null,
  needs: null,
  note: null,
  check: null,
  ownWords: null,
  facts: {},
  ...part,
})
const window = program({ opens: '2027-03-15', closes: '2027-03-30' })

test.each([
  ['2027-03-14', 'next', 'Opens on 15 March 2027. Closes on 30 March 2027.'],
  ['2027-03-15', 'open', '15 days left. Closes on 30 March 2027.'],
  ['2027-03-29', 'open', '1 day left. Closes on 30 March 2027.'],
  ['2027-03-30', 'open', 'Closes today, 30 March 2027.'],
  [
    '2027-03-31',
    'again',
    'The 2027 dates are over. It came back each year, so look again about March.',
  ],
])('on %s a program with two dates is %s', (today, group, text) => {
  expect(when(window, today)).toMatchObject({ group, text })
})

test('only a coming or running closing date goes to Track', () => {
  expect(when(window, '2027-03-01').closesOn).toBe('2027-03-30')
  expect(when(window, '2027-03-20').closesOn).toBe('2027-03-30')
  expect(when(window, '2027-04-01').closesOn).toBeNull()
})

test('a closing date alone means open, and then the month before it', () => {
  const closes = program({ closes: '2027-01-14' })
  expect(when(closes, '2027-01-01').text).toBe('13 days left. Closes on 14 January 2027.')
  expect(when(closes, '2027-01-15').text).toContain('look again about December.')
})

test('the usual month of the data wins over the month of the dates', () => {
  const closes = program({ closes: '2027-01-14', usual: 8 })
  expect(when(closes, '2027-02-01').text).toContain('look again about August.')
})

test('a month without a day opens on its first day', () => {
  const month = program({ opens: '2027-11', closes: '2027-11-28' })
  expect(when(month, '2027-10-31')).toMatchObject({
    group: 'next',
    text: 'Opens in November 2027. Closes on 28 November 2027.',
  })
  expect(when(month, '2027-11-01').group).toBe('open')
})

test('an opening date without a closing date stays open for two months', () => {
  const opens = program({ opens: '2027-02-01' })
  expect(when(opens, '2027-01-31').text).toBe('Opens on 1 February 2027.')
  expect(when(opens, '2027-04-02')).toMatchObject({
    group: 'open',
    text: 'Open from 1 February 2027. The page names no closing date.',
  })
  expect(when(opens, '2027-04-03').text).toContain('The 2027 dates are over.')
})

test('a program without dates says what the tool knows', () => {
  expect(when(program({ anyTime: true }), '2027-06-01')).toMatchObject({
    group: 'any',
    text: 'You can apply at any time.',
  })
  expect(when(program({ usual: 3 }), '2027-06-01').text).toBe(
    'The page names no new dates. Look again about March.',
  )
  expect(when(program(), '2027-06-01')).toMatchObject({
    group: 'unknown',
    text: 'The tool found no dates. Open the page to check.',
  })
  expect(when(program({ read: false }), '2027-06-01')).toMatchObject({
    group: 'unknown',
    text: 'The tool could not read the page. Open it to see the dates.',
  })
})

test('the day to apply is today, the opening day, or the next usual month', () => {
  expect(when(window, '2027-03-20').applyOn).toBe('2027-03-20')
  expect(when(window, '2027-03-01').applyOn).toBe('2027-03-15')
  expect(when(window, '2027-04-01').applyOn).toBe('2028-03-01')
  expect(when(program({ usual: 3 }), '2027-03-09').applyOn).toBe('2027-03-09')
  expect(when(program({ usual: 2 }), '2027-03-09').applyOn).toBe('2028-02-01')
})

const student: Profile = { ...emptyProfile(new Date('2027-01-01')), graduates: 2029 }
const remote: Facts['place'] = {
  value: { mode: 'remote', countries: [], cities: [] },
  line: 'Entirely online.',
}
const secondYears: Facts = { place: remote, year: { value: [2, 2], line: '2nd year only.' } }
const verdict = (part: Partial<Program>, today = '2027-01-01') => {
  const one = program(part)
  return judgeProgram(one, student, when(one, today).applyOn)
}

test('the study year counts on the day to apply, not on the day of the visit', () => {
  // Closed now. It opens again in September 2027, and then the student is in year 3.
  expect(verdict({ facts: secondYears, closes: '2026-10-01' }).answer).toBe('cannot')
  expect(verdict({ facts: secondYears, closes: '2027-02-01' }).answer).toBe('take')
})

test('a condition that the rules cannot check turns a yes into a question', () => {
  const check = { text: 'You need a high rank.', line: 'Top 20% only.' }
  expect(verdict({ facts: secondYears }).answer).toBe('take')
  expect(verdict({ facts: secondYears, check })).toEqual({ answer: 'ask', reasons: [check] })
  expect(verdict({ check }).answer).toBe('ask')
  expect(verdict({ check }).reasons.map(reason => reason.text)).toEqual([
    'You need a high rank.',
    'Ask if a student in your year may apply. It does not say.',
    'Ask where the work is. It does not say.',
  ])
})

test('a condition never hides what stops the student', () => {
  const check = { text: 'You need a high rank.', line: 'Top 20% only.' }
  const third: Facts = { year: { value: [3, 3], line: '3rd year only.' } }
  expect(verdict({ facts: third, check }).reasons[0].line).toBe('3rd year only.')
})

test('a page that could not be read gives one clear question', () => {
  expect(verdict({ read: false })).toEqual({
    answer: 'ask',
    reasons: [
      { text: 'The tool could not read its page. Find who may apply before you do.', line: null },
    ],
  })
})
