/* One internship that two Sources know is one Opening. */
import type { ListedOpening } from './opening.ts'

const BOARDS = ['ashby', 'greenhouse', 'lever', 'workable']

/** Lower is better: the full text, then the company's own page, then Himalayas, then a list. */
const rank = ({ read, source }: ListedOpening) =>
  (read ? 0 : 3) + (BOARDS.includes(source) ? 0 : source === 'himalayas' ? 1 : 2)

const TRACKING = /^(utm_\w+|gh_src|lever-source|lever-origin|source|src|ref|refid|trk)$/i

/** The link without the words that only count visits. */
export function linkOf(address: string): string {
  const url = new URL(address)
  for (const name of [...url.searchParams.keys()]) {
    if (TRACKING.test(name)) url.searchParams.delete(name)
  }
  url.searchParams.sort()
  // Greenhouse has one job at two addresses.
  const host = url.host
    .replace(/^www\./, '')
    .replace(/^(job-)?boards(\.eu)?\.greenhouse/, 'greenhouse')
  const path = url.pathname.replace(/\/(apply|application)?\/?$/, '')
  return `${host}${path}${url.search}`.toLowerCase()
}

/** The Opening that has this link. */
export function openingAt<T extends { url: string }>(
  openings: T[],
  address: string,
): T | undefined {
  const wanted = linkOf(address)
  return openings.find(({ url }) => linkOf(url) === wanted)
}

const words = (text: string, without: RegExp) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(without, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const SUFFIX = /\b(inc|llc|llp|ltd|limited|pvt|private|gmbh|corp|corporation|co|plc|ag|india)\b/g
const SEASON = /\b(summer|winter|spring|fall|autumn|monsoon|20\d\d)\b/g

function keysOf(opening: ListedOpening) {
  const company = words(opening.company, SUFFIX)
  const title = words(opening.title, SEASON).replace(/\binternship\b/g, 'intern')
  return {
    opening,
    link: linkOf(opening.url),
    name: company && title ? `${company}|${title}` : null,
    countries: opening.facts.place?.value.countries ?? [],
  }
}

type Keys = ReturnType<typeof keysOf>

function same(a: Keys, b: Keys): boolean {
  // One Source that shows two has two.
  if (a.opening.source === b.opening.source) return false
  if (a.link === b.link) return true
  const apart =
    a.countries.length > 0 &&
    b.countries.length > 0 &&
    !a.countries.some(country => b.countries.includes(country))
  return a.name !== null && a.name === b.name && !apart
}

/** The Openings without the second copy of any of them, in the same order. */
export function oneOfEach(openings: ListedOpening[]): ListedOpening[] {
  const kept: Keys[] = []
  for (const one of openings.map(keysOf).sort((a, b) => rank(a.opening) - rank(b.opening))) {
    if (!kept.some(other => same(other, one))) kept.push(one)
  }
  const stay = new Set(kept.map(({ opening }) => opening))
  return openings.filter(opening => stay.has(opening))
}
