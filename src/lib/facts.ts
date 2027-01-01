import type { Fact, Facts, Place, Range } from './opening.ts'

/** The first line that a rule accepts, with the value that the rule reads from it. */
function find<T>(lines: string[], rule: (line: string) => T | undefined): Fact<T> | undefined {
  for (const line of lines) {
    const value = rule(line)
    if (value !== undefined) return { value, line }
  }
  return undefined
}

function readBatch(line: string): Range | undefined {
  if (!/\b(batch|graduat\w*|class of|passing out|pass[- ]?outs?)\b/i.test(line)) return undefined
  const years = [...line.matchAll(/\b(20[2-3]\d)\b/g)].map(match => Number(match[1]))
  if (years.length === 0) return undefined
  return [Math.min(...years), Math.max(...years)]
}

const STUDENTS =
  /\b(currently (enrolled|pursuing|studying)|(current|college|university|undergraduate|graduate|engineering) students?|pursuing (a|an|your|their|any)?\s*(\w+['’]?s?\s){0,3}(degree|b\.?\s?tech|b\.?\s?e\b|bachelor)|enrolled in (a|an))\b/i

function readStudents(line: string): boolean | undefined {
  return STUDENTS.test(line) ? true : undefined
}

function readExperience(line: string): number | undefined {
  const match = line.match(
    /\b(\d{1,2})\s*(?:\+|(?:-|–|to)\s*\d{1,2})?\s*\+?\s*years?\b[^.]*\bexperience\b/i,
  )
  const years = Number(match?.[1])
  return years >= 1 ? years : undefined
}

const PERMIT =
  /\b(visas?|work permits?|(work|employment) authori[sz]ation|right to work|(authori[sz]ed|eligible|entitled) to work|immigration)\b/i
const PERMIT_HELP = /\b(sponsor\w*|support|help|assist\w*|arrange|provide|cover)\b/i
const NO_HELP =
  /\b(no|not|non|cannot|unable|without|must|requires?|required|already|only)\b|n['’]t\b/i

/** A question of a form, such as 'Do you need a visa?', states nothing. */
function readPermit(line: string): 'needed' | 'helped' | undefined {
  if (!PERMIT.test(line) || line.endsWith('?')) return undefined
  return PERMIT_HELP.test(line) && !NO_HELP.test(line) ? 'helped' : 'needed'
}

/** Read the Facts of a Posting with fixed rules. Every Fact keeps the exact line. */
export function readFacts(lines: string[], place?: Fact<Place>): Facts {
  const facts: Facts = {}
  const batch = find(lines, readBatch)
  const students = find(lines, readStudents)
  const experience = find(lines, readExperience)
  const permit = find(lines, readPermit)
  if (place) facts.place = place
  if (batch) facts.batch = batch
  if (students) facts.students = students
  if (experience) facts.experience = experience
  if (permit) facts.permit = permit
  return facts
}
