import type { Facts } from './opening.ts'

/** The Shared List is for students who live here. */
export const HOME = 'India'

/**
 * Can a student in India act on it? An internship abroad stays only when its Posting says that
 * the company helps with the work permit. Without this rule, most of the list would be
 * internships that nobody in India can take.
 */
export function withinReach({ place, permit }: Facts): boolean {
  if (!place) return true
  const { mode, countries } = place.value
  if (countries.length === 0 || countries.includes(HOME)) return true
  return mode !== 'remote' && permit?.value === 'helped'
}
