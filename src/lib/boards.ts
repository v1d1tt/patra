/*
  Four company job boards: the links that they give, the addresses of their public APIs, and
  how one of their jobs becomes a Posting. The server reads them for the Shared List, and the
  browser for one link that the Student pastes. There is no request in this file.
*/

import { linesOfHtml, unescapeHtml } from './html.ts'
import type { Place, RawPosting } from './opening.ts'
import { day, each, link, text } from './parse.ts'
import { placeFrom } from './place.ts'
import { linesOfText } from './text.ts'
import { z } from './zod.ts'

export type Board = 'ashby' | 'greenhouse' | 'lever' | 'workable'

/** One job that a link names. */
export interface BoardJob {
  board: Board
  /** The name of the company on the board. */
  token: string
  id: string
}

/** The hosts and the paths of a link to one job. */
const LINKS: Record<Board, [hosts: RegExp, path: RegExp]> = {
  ashby: [/^jobs\.ashbyhq\.com$/, /^\/([^/]+)\/([\w-]+)(?:\/application)?\/?$/],
  greenhouse: [/^(job-boards|boards)(\.eu)?\.greenhouse\.io$/, /^\/([^/]+)\/jobs\/(\d+)\/?$/],
  lever: [/^jobs\.lever\.co$/, /^\/([^/]+)\/([\w-]+)(?:\/apply)?\/?$/],
  workable: [/^apply\.workable\.com$/, /^\/([^/]+)\/j\/(\w+)(?:\/apply)?\/?$/],
}

export function boardJob(url: URL): BoardJob | null {
  for (const [board, [hosts, path]] of Object.entries(LINKS) as [Board, [RegExp, RegExp]][]) {
    const match = hosts.test(url.hostname) && url.pathname.match(path)
    if (match) {
      const [, token = '', id = ''] = match
      return { board, token: decodeURIComponent(token), id }
    }
  }
  return null
}

/** A link of Workable that names the job and not the company. The public API needs the company. */
export const isShortWorkable = (url: URL): boolean =>
  url.hostname === 'apply.workable.com' && /^\/j\/\w+(\/apply)?\/?$/.test(url.pathname)

/** Names of companies for the names of their boards. */
export type BoardNames = Partial<Record<Board, Record<string, string>>>

export function companyName(token: string, names: Record<string, string>): string {
  const key = token.toLowerCase()
  if (Object.hasOwn(names, key)) return names[key] as string
  return token
    .split(/[-_.\s]+/)
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

const part = encodeURIComponent

/** The address of all jobs of one company. */
export const boardAddress: Record<Board, (token: string) => string> = {
  ashby: token => `https://api.ashbyhq.com/posting-api/job-board/${part(token)}`,
  greenhouse: token =>
    `https://boards-api.greenhouse.io/v1/boards/${part(token)}/jobs?content=true`,
  lever: token => `https://api.lever.co/v0/postings/${part(token)}?mode=json`,
  workable: token =>
    `https://apply.workable.com/api/v1/widget/accounts/${part(token)}?details=true`,
}

// Ashby.

const country = z.object({ postalAddress: z.object({ addressCountry: text }).nullish() }).nullish()
const Ashby = z.object({
  id: z.string(),
  title: z.string(),
  employmentType: text,
  location: text,
  secondaryLocations: z.array(z.object({ location: text })).nullish(),
  address: country,
  publishedAt: text,
  isListed: z.boolean().nullish(),
  isRemote: z.boolean().nullish(),
  workplaceType: text,
  jobUrl: link,
  descriptionHtml: text,
})
export type AshbyJob = z.infer<typeof Ashby>

export function ashbyList(answer: unknown): AshbyJob[] {
  const { jobs } = z.object({ jobs: z.unknown() }).parse(answer)
  return each(jobs, Ashby).filter(job => job.isListed !== false)
}

const ASHBY_MODES: Record<string, Place['mode']> = {
  Remote: 'remote',
  Hybrid: 'hybrid',
  OnSite: 'on site',
}

export function ashbyPosting(job: AshbyJob, token: string, company: string): RawPosting {
  const mode = ASHBY_MODES[job.workplaceType ?? ''] ?? (job.isRemote ? 'remote' : undefined)
  return {
    key: `${token}/${job.id}`,
    title: job.title.trim(),
    company,
    companyUrl: `https://jobs.ashbyhq.com/${part(token)}`,
    url: job.jobUrl,
    lines: linesOfHtml(job.descriptionHtml ?? ''),
    place: placeFrom(
      [job.location, ...(job.secondaryLocations ?? []).map(other => other.location)],
      { mode, country: job.address?.postalAddress?.addressCountry },
    ),
    postedOn: day(job.publishedAt),
    closesOn: null,
  }
}

// Greenhouse.

const Greenhouse = z.object({
  id: z.number(),
  title: z.string(),
  company_name: text,
  location: z.object({ name: text }).nullish(),
  absolute_url: link,
  /** HTML, sent as text. */
  content: text,
  first_published: text,
  application_deadline: text,
})
export type GreenhouseJob = z.infer<typeof Greenhouse>

export const greenhouseList = (answer: unknown): GreenhouseJob[] =>
  each(z.object({ jobs: z.unknown() }).parse(answer).jobs, Greenhouse)

export function greenhousePosting(job: GreenhouseJob, token: string, company: string): RawPosting {
  return {
    key: `${token}/${job.id}`,
    title: job.title.trim(),
    company,
    companyUrl: `https://job-boards.greenhouse.io/${part(token)}`,
    url: job.absolute_url,
    lines: linesOfHtml(unescapeHtml(job.content ?? '')),
    place: placeFrom([job.location?.name]),
    postedOn: day(job.first_published),
    closesOn: day(job.application_deadline),
  }
}

// Lever.

const Lever = z.object({
  id: z.string(),
  text: z.string(),
  categories: z
    .object({ location: text, allLocations: z.array(z.string()).nullish(), commitment: text })
    .nullish(),
  country: text,
  workplaceType: text,
  createdAt: z.number().nullish(),
  hostedUrl: link,
  description: text,
  lists: z.array(z.object({ text, content: text })).nullish(),
  additional: text,
})
export type LeverJob = z.infer<typeof Lever>

export const leverList = (answer: unknown): LeverJob[] => each(answer, Lever)

const LEVER_MODES: Record<string, Place['mode']> = {
  remote: 'remote',
  hybrid: 'hybrid',
  onsite: 'on site',
}

export function leverPosting(job: LeverJob, token: string, company: string): RawPosting {
  const where = job.categories
  return {
    key: `${token}/${job.id}`,
    title: job.text.trim(),
    company,
    companyUrl: `https://jobs.lever.co/${part(token)}`,
    url: job.hostedUrl,
    // The parts of the page, in the order of the page.
    lines: [
      ...linesOfHtml(job.description ?? ''),
      ...(job.lists ?? []).flatMap(list => [
        ...linesOfText(list.text ?? ''),
        ...linesOfHtml(list.content ?? ''),
      ]),
      ...linesOfHtml(job.additional ?? ''),
    ],
    place: placeFrom(where?.allLocations?.length ? where.allLocations : [where?.location], {
      mode: LEVER_MODES[job.workplaceType ?? ''],
      country: job.country,
    }),
    postedOn: day(job.createdAt),
    closesOn: null,
  }
}

// Workable.

const Workable = z.object({
  shortcode: z.string(),
  title: z.string(),
  employment_type: text,
  telecommuting: z.boolean().nullish(),
  locations: z.array(z.object({ city: text, region: text, country: text })).nullish(),
  url: link,
  published_on: text,
  description: text,
})
export type WorkableJob = z.infer<typeof Workable>

export const workableList = (answer: unknown): WorkableJob[] =>
  each(z.object({ jobs: z.unknown() }).parse(answer).jobs, Workable)

export function workablePosting(job: WorkableJob, token: string, company: string): RawPosting {
  const places = (job.locations ?? []).map(({ city, region, country }) =>
    [city, region, country].filter(Boolean).join(', '),
  )
  return {
    key: `${token}/${job.shortcode}`,
    title: job.title.trim(),
    company,
    companyUrl: `https://apply.workable.com/${part(token)}`,
    url: job.url,
    lines: linesOfHtml(job.description ?? ''),
    place: placeFrom(places, { mode: job.telecommuting ? 'remote' : undefined }),
    postedOn: day(job.published_on),
    closesOn: null,
  }
}

// One job, for the browser.

/**
 * What to ask for one job, and the Posting in the answer. Greenhouse and Lever give one job;
 * Ashby and Workable give all jobs of the company. `null`: the company no longer offers it.
 */
export function askBoard(
  { board, token, id }: BoardJob,
  names: BoardNames = {},
): {
  address: string
  posting(answer: unknown): RawPosting | null
} {
  // The answers of Ashby and Lever do not name the company.
  const company = companyName(token, names[board] ?? {})
  switch (board) {
    case 'ashby':
      return {
        address: boardAddress.ashby(token),
        posting(answer) {
          const job = ashbyList(answer).find(job => job.id === id)
          return job ? ashbyPosting(job, token, company) : null
        },
      }
    case 'greenhouse':
      return {
        address: `https://boards-api.greenhouse.io/v1/boards/${part(token)}/jobs/${part(id)}`,
        posting(answer) {
          const job = Greenhouse.parse(answer)
          return greenhousePosting(job, token, job.company_name || token)
        },
      }
    case 'lever':
      return {
        address: `https://api.lever.co/v0/postings/${part(token)}/${part(id)}`,
        posting: answer => leverPosting(Lever.parse(answer), token, company),
      }
    case 'workable':
      return {
        address: boardAddress.workable(token),
        posting(answer) {
          const job = workableList(answer).find(job => job.shortcode === id)
          const { name } = z.object({ name: text }).parse(answer)
          return job ? workablePosting(job, token, name || token) : null
        },
      }
  }
}
