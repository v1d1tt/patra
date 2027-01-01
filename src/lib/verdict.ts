import type { Degree, Facts, Range } from './opening.ts'
import { breakMonths, type Profile } from './profile.ts'

/** take: a line proves it. ask: nothing stops you, but something is not said. */
export type Answer = 'take' | 'ask' | 'cannot'

export const ANSWERS: Record<Answer, string> = {
  take: 'You can take it',
  ask: 'Ask first',
  cannot: 'You cannot take it',
}

export interface Reason {
  /** One short sentence for the Student. For 'ask' it says what to ask. */
  text: string
  /** The Proof Line, when the Posting has one. */
  line: string | null
  /** The same question in the words of the Student, for a Letter. */
  question?: string
}

export interface Verdict {
  answer: Answer
  /** The first one is the most important one. */
  reasons: [Reason, ...Reason[]]
}

const FULL_TIME = 35
/** 'Rising senior' and 'entering the final year' name the year that starts after the summer. */
const NEXT_YEAR = /\b(rising|incoming|upcoming|entering)\b/i
const THIS_OR_NEXT_YEAR = /\bin (or |\/ ?)entering\b/i
const LEVEL: Record<Degree, number> = { bachelor: 1, master: 2, phd: 3 }
const DEGREE_NAME: Record<Degree, string> = {
  bachelor: "bachelor's",
  master: "master's",
  phd: 'PhD',
}

/** The study year (1 = first) of a four-year degree at a date. Classes start in August. */
export function studyYear(graduates: number, on: Date): number {
  const endsIn = on.getMonth() >= 7 ? on.getFullYear() + 1 : on.getFullYear()
  return 4 - (graduates - endsIn)
}

const holds = ([from, to]: Range, n: number) => n >= from && n <= to
const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleString('en', { month: 'long', timeZone: 'UTC' })

/** Is the Student in a year that the line names? */
function inYear({ value, line }: NonNullable<Facts['year']>, graduates: number, today: Date) {
  const now = studyYear(graduates, today)
  if (THIS_OR_NEXT_YEAR.test(line)) return holds(value, now) || holds(value, now + 1)
  return holds(value, NEXT_YEAR.test(line) ? now + 1 : now)
}

/** Is the Student in that year only when the work starts? The line can mean then or now. */
const inYearAtStart = ({ year, starts }: Facts, graduates: number, today: Date) =>
  year !== undefined &&
  starts !== undefined &&
  !inYear(year, graduates, today) &&
  inYear(year, graduates, new Date(`${starts.value}-15T00:00:00Z`))

/** What stops the Student for certain. */
function blockers(facts: Facts, profile: Profile, today: Date): Reason[] {
  const { place, permit, degree, students, experience, batch, year } = facts
  const { graduates, home, breakPlace } = profile
  const found: Reason[] = []
  const stop = (text: string, line: string) => found.push({ text, line })

  if (place) {
    const { mode, countries } = place.value
    const abroad = countries.length > 0 && !countries.includes(home)
    if (mode === 'remote' && abroad) stop(`It is not open to ${home}.`, place.line)
    if (mode !== 'remote' && breakPlace === 'remote') {
      stop('It is not remote, and you want remote work only.', place.line)
    }
    if (mode !== 'remote' && abroad && breakPlace === 'home') {
      stop(`It is not in ${home}, and you want to stay there.`, place.line)
    }
    if (mode !== 'remote' && abroad && permit?.value === 'needed') {
      stop('You must already have the right to work there.', permit.line)
    }
  }
  if (degree && LEVEL[degree.value] > LEVEL[profile.degree]) {
    stop(`It is for ${DEGREE_NAME[degree.value]} students.`, degree.line)
  }
  if (students?.value === false) stop('It asks for a finished degree.', students.line)
  if (experience && experience.value >= 2) {
    stop(`It asks for ${experience.value} years of work.`, experience.line)
  }
  if (graduates !== null) {
    if (batch && !holds(batch.value, graduates)) {
      stop(`It is not for the ${graduates} batch.`, batch.line)
    }
    const inNoYear =
      year && !inYear(year, graduates, today) && !inYearAtStart(facts, graduates, today)
    if (inNoYear && profile.degree === 'bachelor') {
      stop('It is not for your year of study.', year.line)
    }
  }
  return found
}

/** What the Posting leaves open for this Student. `read`: Patra has the full text. */
function questions(facts: Facts, profile: Profile, today: Date, read: boolean): Reason[] {
  const { place, permit, students, experience, batch, year, college, hours, months, starts } = facts
  const { graduates, home, termHours, breakFrom, breakTo } = profile
  const found: Reason[] = []
  const ask = (text: string, line: string | null, question?: string) =>
    found.push({ text, line, question })

  const who = batch ?? year ?? students
  if (!read) {
    ask('Patra has only the title and the place. Look in the posting for who may apply.', null)
  } else if (!who) {
    const year = graduates ? `who graduate in ${graduates}` : 'of any year'
    ask(
      'Ask if a student in your year may apply. It does not say.',
      null,
      `Do you take students ${year}?`,
    )
  }
  if (who && graduates === null && (batch || year)) {
    ask('Add the year you graduate to check this line.', who.line)
  }
  if (year && graduates !== null && profile.degree === 'bachelor') {
    if (inYearAtStart(facts, graduates, today)) {
      const question = 'I am in that year of study when the internship starts. Does that count?'
      ask('You are in that year only when it starts. Ask if that counts.', year.line, question)
    }
  }
  if (college) {
    const question = 'Is it also open to students of other colleges?'
    ask('It names certain colleges or courses. Ask if yours counts.', college.line, question)
  }
  if (experience?.value === 1) {
    const question = 'Do my own projects count as experience?'
    ask('Ask if your own projects count as experience.', experience.line, question)
  }

  if (!place) {
    if (read) ask('Ask where the work is. It does not say.', null, `Can I work from ${home}?`)
    else ask('Look in the posting for where it is.', null)
  }
  const away = place !== undefined && place.value.mode !== 'remote'
  if (away && place.value.countries.length > 0 && !place.value.countries.includes(home)) {
    if (permit?.value !== 'helped') {
      const question = `Do you help an intern from ${home} with the work permit?`
      ask('Ask who arranges the work permit.', place.line, question)
    }
  }

  const fullTime = hours !== undefined && hours.value[0] >= FULL_TIME
  const free = breakMonths(profile)
  if ((fullTime || away) && months && months.value[0] > free) {
    ask(
      `Ask if ${free} months is enough. Your break is not longer.`,
      months.line,
      `Is ${free} months long enough?`,
    )
  } else if (fullTime && !(starts && starts.value >= breakFrom && starts.value <= breakTo)) {
    const start = monthName(breakFrom)
    ask(
      `It is full time. Ask if you can start in ${start}.`,
      hours.line,
      `Can I start in ${start}?`,
    )
  }
  if (hours && !fullTime && hours.value[0] > termHours) {
    ask(
      `Ask if ${termHours} hours a week is enough.`,
      hours.line,
      `Is ${termHours} hours a week enough?`,
    )
  }
  return found
}

/** The Verdict for one Student and one Opening. Plain rules: the same input gives the same answer. */
export function judge(facts: Facts, profile: Profile, today = new Date(), read = true): Verdict {
  const [stopped, ...moreStops] = blockers(facts, profile, today)
  if (stopped) return { answer: 'cannot', reasons: [stopped, ...moreStops] }
  const [open, ...moreOpen] = questions(facts, profile, today, read)
  if (open) return { answer: 'ask', reasons: [open, ...moreOpen] }
  const letsIn = facts.batch ?? facts.year ?? facts.students
  return {
    answer: 'take',
    reasons: [{ text: 'This line lets you in.', line: letsIn?.line ?? null }],
  }
}
