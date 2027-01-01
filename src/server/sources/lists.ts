/*
  Open lists of internships on GitHub. A list says where an internship is. Patra takes the
  rows that a student in India may reach, and reads the text behind each link.
*/
import { z } from 'zod'
import type { License, Place } from '../../lib/opening.ts'
import { day, each, link, text } from '../../lib/parse.ts'
import { placeFrom } from '../../lib/place.ts'
import { linkOf } from '../../lib/same.ts'
import { workOf } from '../../lib/work.ts'
import { getJson } from './get.ts'
import { type Read, readLink } from './pages.ts'
import type { RawPosting, Source } from './source.ts'

const RAW = 'https://raw.githubusercontent.com'
const CC_BY: License = { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' }
/** The MIT license asks for its notice, which the file in the repository has. */
const mit = (repository: string): License => ({
  name: 'MIT',
  url: `https://github.com/${repository}/blob/main/LICENSE`,
})

/** One row of a list, in one shape for all lists. */
export interface Row {
  title: string
  company: string
  url: string
  places: string[]
  country?: string | null
  mode?: Place['mode']
  /** The list says that the company helps with the work permit. */
  visa?: boolean
  postedOn: string | null
  closesOn?: string | null
}

const YC = /(^|\.)ycombinator\.com$/

function placeOf({ places, country, mode }: Row) {
  return placeFrom(places, { country, mode })
}

/** A tech internship in India, remote for the world, or abroad with help for the permit. */
export function mayReach(row: Row): boolean {
  if (workOf(row.title).length === 0 || YC.test(new URL(row.url).hostname)) return false
  if (row.visa) return true
  const place = placeOf(row)?.value
  if (!place) return false
  return place.countries.includes('India') || (place.mode === 'remote' && !place.countries.length)
}

export function rowPosting(row: Row, read: Exclude<Read, 'gone'>): RawPosting {
  return {
    key: linkOf(row.url),
    title: row.title.trim(),
    company: row.company.trim(),
    companyUrl: read?.companyUrl ?? null,
    url: row.url,
    // No line means that Patra has only the title and the place.
    lines: read?.lines ?? [],
    place: read?.place ?? placeOf(row),
    postedOn: read?.postedOn ?? row.postedOn,
    closesOn: read?.closesOn ?? row.closesOn ?? null,
  }
}

export interface List {
  id: string
  name: string
  repository: string
  license: License
  /** The raw files, under the repository. */
  files: string[]
  rows(file: unknown): Row[]
}

export function listSource({ id, name, repository, license, files, rows }: List): Source {
  return {
    id,
    name,
    home: `https://github.com/${repository}`,
    license,
    async *read(signal) {
      const answers = await Promise.all(
        files.map(file => getJson(`${RAW}/${repository}/main/${file}`, signal)),
      )
      const all = answers.flatMap(rows)
      // A list with rows and none in reach is normal. A list without rows is broken.
      if (all.length === 0) throw new Error('the list has no rows')
      // One link can be in a list twice, written in two ways.
      const found = new Map(all.filter(mayReach).map(row => [linkOf(row.url), row]))
      const reads = [...found.values()].map(async row => {
        const read = await readLink(row.url, signal)
        return read === 'gone' ? [] : [rowPosting(row, read)]
      })
      for (const read of reads) yield await read
    },
  }
}

const Dream = z.object({
  title: z.string(),
  company: z.string(),
  url: link,
  location: text,
  locationCountryCode: text,
  remoteType: text,
  postedAt: text,
})
const DREAM_MODES: Record<string, Place['mode']> = {
  remote: 'remote',
  hybrid: 'hybrid',
  onsite: 'on site',
}

const Iitian = z.object({
  role: z.string(),
  company: z.string(),
  url: link,
  where: text,
  kind: text,
  deadline: text,
})

const Dougal = z.object({
  title: z.string(),
  company: z.string(),
  url: link,
  locs: z.array(z.string()).nullish(),
  remote: z.boolean().nullish(),
  visa: text,
  posted: text,
})

const Zshah = z.object({
  title: z.string(),
  company: z.string(),
  url: link,
  location: text,
  is_open: z.boolean(),
  sponsorship: text,
  posted_at: text,
})

export const dreamwork: List = {
  id: 'dreamwork',
  name: 'Dreamwork list',
  repository: 'dreamworkhq/Open-Tech-Internships-2027',
  license: mit('dreamworkhq/Open-Tech-Internships-2027'),
  files: ['data/international-listings.json', 'data/listings.json'],
  rows: file =>
    each(z.object({ listings: z.unknown() }).parse(file).listings, Dream).map(job => ({
      title: job.title,
      company: job.company,
      url: job.url,
      places: job.location ? [job.location] : [],
      country: job.locationCountryCode,
      mode: DREAM_MODES[job.remoteType ?? ''],
      postedOn: day(job.postedAt),
    })),
}

export const iitian: List = {
  id: 'iitian',
  name: 'IITian Vibes list',
  repository: 'iitian-vibes/India-Tech-Internships',
  license: CC_BY,
  files: ['data/desk.json'],
  rows: file =>
    each(file, Iitian)
      .filter(job => job.kind === 'Internship')
      .map(job => ({
        title: job.role,
        company: job.company,
        url: job.url,
        places: job.where ? [job.where] : [],
        postedOn: null,
        closesOn: day(job.deadline),
      })),
}

export const dougal: List = {
  id: 'dougal',
  name: 'Dougal Paw list',
  repository: 'dougal-paw/internships-2027',
  license: CC_BY,
  files: ['internships.json'],
  rows: file =>
    each(z.object({ internships: z.unknown() }).parse(file).internships, Dougal).map(job => ({
      title: job.title,
      company: job.company,
      url: job.url,
      places: job.locs ?? [],
      mode: job.remote ? 'remote' : undefined,
      visa: job.visa === 'offered',
      postedOn: day(job.posted),
    })),
}

export const zshah: List = {
  id: 'zshah',
  name: 'Zshah101 list',
  repository: 'zshah101/Automated-List-Of-Summer-2027-and-Fall-2026-Tech-Internships',
  license: mit('zshah101/Automated-List-Of-Summer-2027-and-Fall-2026-Tech-Internships'),
  files: ['data/jobs.json'],
  rows: file =>
    each(Object.values(z.record(z.string(), z.unknown()).parse(file)), Zshah)
      .filter(job => job.is_open)
      .map(job => ({
        title: job.title,
        company: job.company,
        url: job.url,
        places: job.location ? [job.location] : [],
        visa: job.sponsorship === 'offers',
        postedOn: day(job.posted_at),
      })),
}

export const lists = [dreamwork, iitian, dougal, zshah].map(listSource)
