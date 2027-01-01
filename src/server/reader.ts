import { readFacts } from '../lib/facts.ts'
import type { Opening } from '../lib/opening.ts'
import { withinReach } from '../lib/reach.ts'
import { workOf } from '../lib/work.ts'
import type { RawPosting } from './sources/source.ts'

/** One row of the table `postings`. */
export type Row = Omit<Opening, 'source'> & { lines: string[] }

/** The Reader: keep the tech internships that a student in India can act on, with their Facts. */
export function readPostings(source: string, postings: RawPosting[]): Row[] {
  return postings.flatMap(posting => {
    const work = workOf(posting.title)
    if (work.length === 0) return []
    const { key, title, company, companyUrl, url, lines, place, pay, postedOn, closesOn } = posting
    const facts = { ...readFacts([title, ...lines], place), ...(pay && { pay }) }
    if (!withinReach(facts)) return []
    const id = `${source}:${key}`
    return [{ id, title, company, companyUrl, url, work, lines, facts, postedOn, closesOn }]
  })
}
