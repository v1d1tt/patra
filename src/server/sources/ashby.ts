import { z } from 'zod'
import type { Place } from '../../lib/opening.ts'
import { placeFrom } from '../../lib/place.ts'
import { linesOfHtml } from '../../lib/text.ts'
import { boardSource, INTERN, shared } from './board.ts'
import boards from './boards.json' with { type: 'json' }
import { getJson } from './get.ts'
import { day, each, link, text } from './parse.ts'
import type { RawPosting } from './source.ts'

const country = z.object({ postalAddress: z.object({ addressCountry: text }).nullish() }).nullish()
const Job = z.object({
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
export type AshbyJob = z.infer<typeof Job>

const MODES: Record<string, Place['mode']> = {
  Remote: 'remote',
  Hybrid: 'hybrid',
  OnSite: 'on site',
}

export const ashbyJobs = shared(async (token, signal) => {
  const answer = await getJson(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}`,
    signal,
  )
  const { jobs } = z.object({ jobs: z.unknown() }).parse(answer)
  return each(jobs, Job).filter(job => job.isListed !== false)
})

export const isAshbyIntern = (job: AshbyJob) =>
  job.employmentType === 'Intern' || INTERN.test(job.title)

export function ashbyPosting(job: AshbyJob, token: string, company: string): RawPosting {
  const mode = MODES[job.workplaceType ?? ''] ?? (job.isRemote ? 'remote' : undefined)
  return {
    key: `${token}/${job.id}`,
    title: job.title.trim(),
    company,
    companyUrl: `https://jobs.ashbyhq.com/${encodeURIComponent(token)}`,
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

export const ashby = boardSource({
  id: 'ashby',
  name: 'Ashby',
  home: 'https://www.ashbyhq.com',
  boards: boards.ashby,
  jobs: ashbyJobs,
  isIntern: isAshbyIntern,
  posting: ashbyPosting,
})
