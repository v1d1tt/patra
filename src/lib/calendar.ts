// The dates of the Applications as a calendar file (RFC 5545) and as links to Google Calendar.
import { addDays } from './next-step.ts'
import type { Application } from './vault.ts'

export interface CalendarDate {
  /** The same for one record and one kind of date, so that a second import replaces it. */
  uid: string
  on: string
  title: string
  details: string
  url: string
  /** It grows with each change, so that a calendar takes the newer one. */
  revision: number
}

export function datesOf(applications: Application[]): CalendarDate[] {
  return applications.flatMap(({ state, title, company, url, closesOn, next, changedAt }) => {
    if (state === 'closed') return []
    const date = (kind: string, on: string, what: string): CalendarDate => ({
      uid: `${kind}:${url}`,
      on,
      title: `${what}: ${title}, ${company}`,
      details: url,
      url,
      revision: Math.floor(changedAt / 1000),
    })
    return [
      // After it is sent, the closing date is of no use.
      ...(state === 'saved' && closesOn ? [date('closes', closesOn, 'Closes')] : []),
      ...(next ? [date('step', next.on, next.what)] : []),
    ]
  })
}

const compact = (day: string) => day.replaceAll('-', '')

/** A TEXT value. A new line becomes the two letters \n, so no text can add a line. */
const escaped = (text: string) =>
  text
    .replace(/[\\;,]/g, '\\$&')
    .replace(/\r\n|\r|\n/g, '\\n')
    // biome-ignore lint/suspicious/noControlCharactersInRegex: RFC 5545 forbids them in a value.
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')

const MOST_OCTETS = 75

/** Cut a long line. Each next part starts with a space, and no character is cut in two. */
function folded(line: string): string {
  const encoder = new TextEncoder()
  let out = ''
  let octets = 0
  for (const character of line) {
    const size = encoder.encode(character).length
    if (octets + size > MOST_OCTETS) {
      out += '\r\n '
      octets = 1
    }
    out += character
    octets += size
  }
  return out
}

export function icsFile(dates: CalendarDate[], now: Date): string {
  const stamp = `${now.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`
  const events = dates.flatMap(({ uid, on, title, details, url, revision }) => [
    'BEGIN:VEVENT',
    `UID:${escaped(uid)}`,
    `DTSTAMP:${stamp}`,
    `SEQUENCE:${revision}`,
    `DTSTART;VALUE=DATE:${compact(on)}`,
    // The end is the first day after the event.
    `DTEND;VALUE=DATE:${compact(addDays(on, 1))}`,
    `SUMMARY:${escaped(title)}`,
    `DESCRIPTION:${escaped(details)}`,
    // A URI has no escapes. A line break cannot be in a URL that the tool keeps.
    `URL:${url.replace(/[\r\n]/g, '')}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escaped(title)}`,
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
  ])
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Patra//Track//EN',
    ...events,
    'END:VCALENDAR',
    '',
  ]
    .map(folded)
    .join('\r\n')
}

/** A new event in Google Calendar, filled in. Nothing is sent until the Student opens it. */
export function googleLink({ on, title, details }: CalendarDate): string {
  const dates = `${compact(on)}/${compact(addDays(on, 1))}`
  const query = new URLSearchParams({ action: 'TEMPLATE', text: title, dates, details })
  return `https://calendar.google.com/calendar/render?${query}`
}
