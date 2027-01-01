import type { Facts } from './opening.ts'
import type { Profile } from './profile.ts'
import { judge, type Reason, type Verdict } from './verdict.ts'

/** The kinds of Program, with the words for a choice. */
export const KINDS = {
  'open source': 'open source',
  'AI safety': 'AI safety',
  'research abroad': 'research abroad',
  'research in India': 'research in India',
  government: 'government programs',
  company: 'company programs and contests',
  builder: 'programs for builders and founders',
} as const
export type Kind = keyof typeof KINDS

/** A student program, as the tool read it on one day. */
export interface Program {
  id: string
  name: string
  organiser: string
  kind: Kind
  /** The page that has the Proof Lines. */
  url: string
  /** The page with the dates, when it is another one. */
  datesUrl?: string
  checkedOn: string
  /** false: the site did not let the tool read the page. */
  read: boolean
  /** A day, or a month such as 2027-11 when the page names no day. */
  opens: string | null
  closes: string | null
  /** The month in which applications usually open, 1 to 12. */
  usual: number | null
  anyTime: boolean
  pay: string | null
  place: string | null
  length: string | null
  needs: string | null
  /** One more thing that the Student must know, in words. */
  note: string | null
  /** A condition that the rules of the Verdict cannot check. */
  check: { text: string; line: string } | null
  /** It can reject an application that an AI wrote. */
  ownWords: { line: string | null } | null
  facts: Facts
}

/** The groups of the page, in the order of use. */
export const GROUPS = {
  open: 'Open now',
  next: 'Opens next',
  any: 'Any time',
  again: 'Look again',
  unknown: 'No dates',
} as const
export type Group = keyof typeof GROUPS

export interface When {
  group: Group
  /** What the page says about the dates on this day. */
  text: string
  /** Inside a group, the smallest comes first. */
  sort: string
  /** The closing date, only when it is not over. */
  closesOn: string | null
  /** The day on which the Student can apply. The study year counts on this day. */
  applyOn: string
}

/** Without a closing date, an opening counts as open for this many days. */
const OPEN_DAYS = 60

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const monthOf = (date: string) => Number(date.slice(5, 7))
const inWords = (day: string) =>
  `${Number(day.slice(8))} ${MONTHS[monthOf(day) - 1]} ${day.slice(0, 4)}`
const daysFrom = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000

/** The next day on or after today that is in this month. */
function nextIn(month: number, today: string): string {
  if (month === monthOf(today)) return today
  const year = Number(today.slice(0, 4)) + (month < monthOf(today) ? 1 : 0)
  return `${year}-${String(month).padStart(2, '0')}-01`
}

/** What the page says for this day. An old date is never shown as a coming one. */
export function when(program: Program, today: string): When {
  const { opens, closes, usual, anyTime, read } = program
  const start = opens?.length === 7 ? `${opens}-01` : opens
  const month =
    usual ?? (start ? monthOf(start) : closes ? ((monthOf(closes) + 10) % 12) + 1 : null)

  const over = (year: string): When => {
    const applyOn = month ? nextIn(month, today) : today
    const again = month
      ? `If it comes back, look again about ${MONTHS[month - 1]}.`
      : 'Look at the page for new ones.'
    const text = `The ${year} dates are over. ${again}`
    return { group: 'again', text, sort: applyOn, closesOn: null, applyOn }
  }

  if (closes && today > closes) return over(closes.slice(0, 4))
  if (opens && start && today < start) {
    const first =
      opens.length === 7
        ? `Opens in ${MONTHS[monthOf(start) - 1]} ${opens.slice(0, 4)}.`
        : `Opens on ${inWords(opens)}.`
    const text = closes ? `${first} Closes on ${inWords(closes)}.` : first
    return { group: 'next', text, sort: start, closesOn: closes, applyOn: start }
  }
  const now = { group: 'open', closesOn: closes, applyOn: today } as const
  if (closes) {
    const left = daysFrom(today, closes)
    const text =
      left === 0
        ? `Closes today, ${inWords(closes)}.`
        : `${left} ${left === 1 ? 'day' : 'days'} left. Closes on ${inWords(closes)}.`
    return { ...now, text, sort: closes }
  }
  if (start) {
    if (daysFrom(start, today) > OPEN_DAYS) return over(start.slice(0, 4))
    const text = `Open from ${inWords(start)}. The page names no closing date.`
    return { ...now, text, sort: '9999' }
  }
  if (anyTime) {
    return { ...now, group: 'any', text: 'You can apply at any time.', sort: program.name }
  }
  if (usual) {
    const applyOn = nextIn(usual, today)
    const text = `The page names no new dates. Look again about ${MONTHS[usual - 1]}.`
    return { group: 'again', text, sort: applyOn, closesOn: null, applyOn }
  }
  const text = read
    ? 'The tool found no dates. Open the page to check.'
    : 'The tool could not read the page. Open it to see the dates.'
  return { ...now, group: 'unknown', text, sort: program.name }
}

const UNREAD: Reason = {
  text: 'The tool could not read its page. Find who may apply before you do.',
  line: null,
}

/** The Verdict for one Student and one Program, as it is on the day to apply. */
export function judgeProgram(program: Program, profile: Profile, applyOn: string): Verdict {
  if (!program.read) return { answer: 'ask', reasons: [UNREAD] }
  const verdict = judge(program.facts, profile, new Date(`${applyOn}T12:00:00`))
  if (!program.check || verdict.answer === 'cannot') return verdict
  const rest = verdict.answer === 'ask' ? verdict.reasons : []
  return { answer: 'ask', reasons: [program.check, ...rest] }
}
