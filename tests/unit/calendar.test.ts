import { expect, test } from 'vitest'
import { datesOf, googleLink, icsFile } from '../../src/lib/calendar.ts'
import type { Application } from '../../src/lib/vault.ts'

const now = new Date('2027-01-10T08:09:10.123Z')
const application = (more: Partial<Application> = {}): Application => ({
  id: 'https://example.com/a',
  kind: 'internship',
  title: 'Software Intern',
  company: 'Example Labs',
  url: 'https://example.com/a',
  from: null,
  state: 'saved',
  closesOn: '2027-01-31',
  next: { on: '2027-01-29', what: 'Apply', kind: 'apply' },
  followUps: 0,
  notes: 'private note',
  changedAt: 1_800_000_000_999,
  ...more,
})
const file = (...applications: Application[]) => icsFile(datesOf(applications), now)
/** Undo the folding, as a reader of the file does. */
const unfolded = (ics: string) => ics.replaceAll('\r\n ', '')
const lines = (ics: string) => unfolded(ics).split('\r\n')
const octets = (line: string) => new TextEncoder().encode(line).length

test('each line ends with CRLF, and the file has the parts that RFC 5545 asks for', () => {
  const ics = file(application())
  expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  expect(ics.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/)
  const all = lines(ics)
  expect(all.slice(0, 3)).toEqual(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Patra//Track//EN'])
  expect(all.filter(line => line === 'BEGIN:VEVENT')).toHaveLength(2)
  expect(all.filter(line => line === 'END:VEVENT')).toHaveLength(2)
  expect(all.filter(line => line === 'DTSTAMP:20270110T080910Z')).toHaveLength(2)
})

test('a date is a whole day: it ends on the next day', () => {
  const ics = file(application())
  expect(ics).toContain('\r\nDTSTART;VALUE=DATE:20270131\r\nDTEND;VALUE=DATE:20270201\r\n')
})

test('each event has an alarm one day before', () => {
  const ics = unfolded(file(application({ closesOn: null })))
  expect(ics).toContain(
    'BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Apply: Software Intern\\, Example Labs\r\nTRIGGER:-P1D\r\nEND:VALARM\r\n',
  )
})

test('the uid stays for each record and kind of date, and the sequence grows', () => {
  const uids = (ics: string) => lines(ics).filter(line => line.startsWith('UID:'))
  const first = file(application())
  const second = file(
    application({
      state: 'saved',
      title: 'New title',
      next: { on: '2027-03-01', what: 'Other words' },
      changedAt: 1_800_000_100_000,
    }),
  )
  expect(uids(first)).toEqual([
    'UID:closes:https://example.com/a',
    'UID:step:https://example.com/a',
  ])
  expect(uids(second)).toEqual(uids(first))
  expect(lines(first)).toContain('SEQUENCE:1800000000')
  expect(lines(second)).toContain('SEQUENCE:1800000100')
  expect(uids(file(application({ url: 'https://example.com/b' })))).not.toEqual(uids(first))
})

test('text is escaped, and no text can start a new line of the file', () => {
  const ics = file(
    application({
      title: 'C; C++, and \\ more\r\nEND:VCALENDAR\nX\rY\u0000\u007f',
      url: 'https://example.com/a?x=1,2;3',
      closesOn: null,
    }),
  )
  const all = lines(ics)
  expect(all.find(line => line.startsWith('SUMMARY:'))).toBe(
    'SUMMARY:Apply: C\\; C++\\, and \\\\ more\\nEND:VCALENDAR\\nX\\nY\\, Example Labs',
  )
  expect(all.filter(line => line === 'END:VCALENDAR')).toHaveLength(1)
  expect(all).toContain('UID:step:https://example.com/a?x=1\\,2\\;3')
  expect(all).toContain('URL:https://example.com/a?x=1,2;3')
  expect(ics).not.toContain('\u0000')
  expect(ics).not.toContain('\u007f')
})

test('no line is longer than 75 octets, and no character is cut', () => {
  const title = 'पात्र '.repeat(40) + '𝔸'.repeat(50) + 'x'.repeat(200)
  const ics = file(application({ title }))
  for (const line of ics.split('\r\n')) expect(octets(line)).toBeLessThanOrEqual(75)
  expect(ics.split('\r\n').some(line => octets(line) === 75)).toBe(true)
  expect(unfolded(ics)).toContain(`SUMMARY:Apply: ${title}\\, Example Labs`)
  // A line with a cut character has a lone half of it.
  for (const line of ics.split('\r\n')) expect(line.isWellFormed()).toBe(true)
})

test('a line of 75 octets is not folded, and one of 76 is', () => {
  const date = { uid: 'x', on: '2027-01-01', details: '', url: 'https://example.com', revision: 1 }
  const summary = (length: number) =>
    icsFile([{ ...date, title: 'x'.repeat(length - 'SUMMARY:'.length) }], now)
  expect(summary(75)).toContain(`\r\nSUMMARY:${'x'.repeat(67)}\r\n`)
  expect(summary(76)).toContain(`\r\nSUMMARY:${'x'.repeat(67)}\r\n x\r\n`)
})

test('the dates: closing for what is still to apply, steps for all but closed', () => {
  const of = (one: Application) => datesOf([one]).map(date => date.uid.split(':')[0])
  expect(of(application())).toEqual(['closes', 'step'])
  expect(of(application({ state: 'applied' }))).toEqual(['step'])
  expect(of(application({ state: 'closed' }))).toEqual([])
  expect(of(application({ next: null, closesOn: null }))).toEqual([])
})

test('notes are not in the calendar', () => {
  expect(file(application())).not.toContain('private note')
  expect(JSON.stringify(datesOf([application()]))).not.toContain('private note')
})

test('the Google Calendar link holds the day, the title and the link of the posting', () => {
  const [, step] = datesOf([application({ title: 'A&B #1' })])
  if (!step) throw new Error('no step')
  const link = new URL(googleLink(step))
  expect(link.origin + link.pathname).toBe('https://calendar.google.com/calendar/render')
  expect(Object.fromEntries(link.searchParams)).toEqual({
    action: 'TEMPLATE',
    text: 'Apply: A&B #1, Example Labs',
    dates: '20270129/20270130',
    details: 'https://example.com/a',
  })
})
