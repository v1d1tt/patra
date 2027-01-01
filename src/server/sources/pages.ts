/*
  The text of one internship from a link in a list. The link comes from a stranger, so only
  the board APIs and a fixed list of job pages are read. A job page holds a JobPosting block
  for search engines, and only that block is read.
*/
import { Parser } from 'htmlparser2'
import { z } from 'zod'
import { placeFrom } from '../../lib/place.ts'
import { linesOfHtml, linesOfText } from '../../lib/text.ts'
import { ashbyJobs, ashbyPosting } from './ashby.ts'
import { shared } from './board.ts'
import boards from './boards.json' with { type: 'json' }
import { getText, Refused } from './get.ts'
import { greenhouseJobs, greenhousePosting } from './greenhouse.ts'
import { leverJobs, leverPosting } from './lever.ts'
import { day, text, unescapeHtml } from './parse.ts'
import type { RawPosting } from './source.ts'
import { workableJobs, workablePosting } from './workable.ts'

/** What Patra takes from the text of a link. 'gone': the company no longer offers it. */
export type Found = Partial<RawPosting> & { lines: string[] }
export type Read = Found | 'gone' | null

/**
 * Host, and the start of the path that its robots.txt allows. Each host was checked on
 * 2027-01-01: robots.txt allows the page, and the page holds a JobPosting block.
 */
const JOB_PAGES: Record<string, string> = {
  'adobe.wd5.myworkdayjobs.com': '/external_experienced/',
  'ag.wd3.myworkdayjobs.com': '/airbus/',
  'apply.careers.microsoft.com': '/careers/job/',
  'areteir.wd1.myworkdayjobs.com': '/arete-careers/',
  'bakertilly.wd5.myworkdayjobs.com': '/btcareers/',
  'careers.qualcomm.com': '/careers/job/',
  'djeholdings.wd5.myworkdayjobs.com': '/edelman-careers-e200/',
  'geaerospace.wd5.myworkdayjobs.com': '/ge_externalsite/',
  'jll.wd1.myworkdayjobs.com': '/jllcareers/',
  'labcorp.wd1.myworkdayjobs.com': '/external/',
  'marvell.wd1.myworkdayjobs.com': '/marvellcareers/',
  'motorolasolutions.wd5.myworkdayjobs.com': '/careers/',
  'nvidia.wd5.myworkdayjobs.com': '/nvidiaexternalcareersite/',
  'puma.wd502.myworkdayjobs.com': '/jobs_at_puma/',
  'revvity.wd103.myworkdayjobs.com': '/external/',
  'valeo.wd3.myworkdayjobs.com': '/valeo_jobs/',
  'www.quadeye.com': '/jobs/',
}
const LARGEST_PAGE = 2_000_000

export function isJobPage(url: URL): boolean {
  const start = JOB_PAGES[url.hostname]
  return (
    start !== undefined &&
    url.protocol === 'https:' &&
    !url.port &&
    !url.username &&
    url.pathname.toLowerCase().startsWith(start)
  )
}

const name = z
  .union([z.string(), z.object({ name: text }).transform(found => found.name)])
  .nullish()
const where = z.object({
  address: z.object({ addressLocality: text, addressCountry: name }).nullish(),
})
const oneOrMore = <T>(shape: z.ZodType<T>) =>
  z.union([z.array(shape), shape.transform(one => [one])]).nullish()
const JobPosting = z.object({
  '@type': z.literal('JobPosting'),
  description: z.string().min(1),
  datePosted: text,
  validThrough: text,
  jobLocationType: text,
  jobLocation: oneOrMore(where),
  applicantLocationRequirements: oneOrMore(z.object({ name: text })),
})

/** The JSON of each `application/ld+json` block of a page. */
function blocks(html: string): unknown[] {
  const found: unknown[] = []
  let open: string | null = null
  const parser = new Parser({
    onopentag(tag, attributes) {
      if (tag === 'script' && attributes.type === 'application/ld+json') open = ''
    },
    ontext(words) {
      if (open !== null) open += words
    },
    onclosetag(tag) {
      if (tag !== 'script' || open === null) return
      try {
        const value = JSON.parse(open)
        found.push(...[value].flat(), ...[value?.['@graph'] ?? []].flat())
      } catch {
        // A broken block is no block.
      }
      open = null
    },
  })
  parser.end(html)
  return found
}

/** The description is HTML, or plain text with its own line breaks and list marks. */
function linesOf(description: string): string[] {
  if (/<[a-z][^>]*>/i.test(description)) return linesOfHtml(description)
  return linesOfText(unescapeHtml(description).replace(/ [*•➢▪] /g, '\n'))
}

/** Some job pages say 'remote' in the block and 'on-site' in the text. The text is right. */
const ON_SITE = /\blocation\b.{0,20}\bon[- ]?site\b/i

export function fromJobPage(html: string): Read {
  for (const block of blocks(html)) {
    const job = JobPosting.safeParse(block).data
    if (!job) continue
    const lines = linesOf(job.description)
    const offices = (job.jobLocation ?? []).flatMap(office => office.address ?? [])
    const remote = job.jobLocationType === 'TELECOMMUTE' && !lines.some(line => ON_SITE.test(line))
    const may = (job.applicantLocationRequirements ?? []).map(country => country.name)
    const words =
      remote && may.length > 0
        ? may
        : offices.map(({ addressLocality: city, addressCountry: country }) =>
            country && city?.includes(country) ? city : [city, country].filter(Boolean).join(', '),
          )
    return {
      lines,
      place: placeFrom(words, {
        mode: remote ? 'remote' : undefined,
        country: offices[0]?.addressCountry,
      }),
      postedOn: day(job.datePosted),
      closesOn: day(job.validThrough),
    }
  }
  // Workday says it in this way when the company took the opening down.
  return /postingAvailable:\s*false/.test(html) ? 'gone' : null
}

const jobPage = shared(async (url, signal): Promise<Read> => {
  try {
    const start = new URL(url)
    const may = (next: URL) => isJobPage(next) && next.host === start.host
    return fromJobPage(
      await getText(url, signal, { accept: 'text/html', limit: LARGEST_PAGE, may }),
    )
  } catch (cause) {
    if (cause instanceof Refused && (cause.status === 404 || cause.status === 410)) return 'gone'
    throw cause
  }
})

/** The one job of a board. A board that answers without it took it down. */
async function fromBoard<Job>(
  jobs: Promise<Job[]>,
  is: (job: Job) => boolean,
  posting: (job: Job) => RawPosting,
): Promise<Read> {
  const job = (await jobs).find(is)
  return job ? posting(job) : 'gone'
}

type Names = Record<string, string>
const company = (names: Names, token: string) => names[token] ?? token

interface BoardLink {
  hosts: RegExp
  path: RegExp
  read(token: string, id: string, signal: AbortSignal): Promise<Read>
}

const BOARDS: BoardLink[] = [
  {
    hosts: /^(job-boards|boards)(\.eu)?\.greenhouse\.io$/,
    path: /^\/([^/]+)\/jobs\/(\d+)\/?$/,
    read: (token, id, signal) =>
      fromBoard(
        greenhouseJobs(token, signal),
        job => String(job.id) === id,
        job => greenhousePosting(job, token, company(boards.greenhouse, token)),
      ),
  },
  {
    hosts: /^jobs\.lever\.co$/,
    path: /^\/([^/]+)\/([\w-]+)(?:\/apply)?\/?$/,
    read: (token, id, signal) =>
      fromBoard(
        leverJobs(token, signal),
        job => job.id === id,
        job => leverPosting(job, token, company(boards.lever, token)),
      ),
  },
  {
    hosts: /^jobs\.ashbyhq\.com$/,
    path: /^\/([^/]+)\/([\w-]+)(?:\/application)?\/?$/,
    read: (token, id, signal) =>
      fromBoard(
        ashbyJobs(token, signal),
        job => job.id === id,
        job => ashbyPosting(job, token, company(boards.ashby, token)),
      ),
  },
  {
    hosts: /^apply\.workable\.com$/,
    path: /^\/([^/]+)\/j\/(\w+)(?:\/apply)?\/?$/,
    read: (token, id, signal) =>
      fromBoard(
        workableJobs(token, signal),
        job => job.shortcode === id,
        job => workablePosting(job, token, company(boards.workable, token)),
      ),
  },
]

/** Read the text behind a link. `null`: Patra may not read it, or could not. */
export async function readLink(link: string, signal: AbortSignal): Promise<Read> {
  try {
    const url = new URL(link)
    if (url.protocol !== 'https:') return null
    for (const board of BOARDS) {
      const match = board.hosts.test(url.hostname) && url.pathname.match(board.path)
      if (match) {
        const [, token = '', id = ''] = match
        return await board.read(decodeURIComponent(token), id, signal)
      }
    }
    return isJobPage(url) ? await jobPage(url.href, signal) : null
  } catch (cause) {
    console.error(`${link}: ${cause instanceof Error ? cause.message : cause}`)
    return null
  }
}
