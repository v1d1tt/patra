import { readFacts } from '../lib/facts.ts'
import type { Opening } from '../lib/opening.ts'
import { withinReach } from '../lib/reach.ts'
import { workOf } from '../lib/work.ts'
import type { RawPosting } from './sources/source.ts'

/** One row of the table `postings`. */
export type Row = Omit<Opening, 'source'> & { lines: string[] }

const LONGEST_TITLE = 300
/** What Postgres cannot keep: a NUL, and half of an emoji. */
const clean = (text: string) => text.replaceAll('\u0000', '').toWellFormed()
const day = (date: string | null) => (date && /^\d{4}-\d\d-\d\d$/.test(date) ? date : null)

/** The Reader: keep the tech internships that a student in India can act on, with their Facts. */
export function readPostings(source: string, postings: RawPosting[]): Row[] {
  return postings.flatMap(posting => {
    const title = clean(posting.title)
    const work = title.length > LONGEST_TITLE ? [] : workOf(title)
    if (work.length === 0) return []
    const { key, companyUrl, url, place, pay } = posting
    const [company, lines] = [clean(posting.company), posting.lines.map(clean)]
    const [postedOn, closesOn] = [day(posting.postedOn), day(posting.closesOn)]
    const facts = { ...readFacts([title, ...lines], place), ...(pay && { pay }) }
    if (!withinReach(facts)) return []
    const id = `${source}:${key}`
    return [{ id, title, company, companyUrl, url, work, lines, facts, postedOn, closesOn }]
  })
}
