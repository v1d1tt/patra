import { z } from 'zod'
import { placeFrom } from '../../lib/place.ts'
import { linesOfHtml } from '../../lib/text.ts'
import { boardSource, INTERN, shared } from './board.ts'
import boards from './boards.json' with { type: 'json' }
import { getJson } from './get.ts'
import { day, each, link, text } from './parse.ts'
import type { RawPosting } from './source.ts'

const Job = z.object({
  shortcode: z.string(),
  title: z.string(),
  employment_type: text,
  telecommuting: z.boolean().nullish(),
  locations: z.array(z.object({ city: text, region: text, country: text })).nullish(),
  url: link,
  published_on: text,
  description: text,
})
export type WorkableJob = z.infer<typeof Job>

export const workableJobs = shared(async (token, signal) => {
  const answer = await getJson(
    `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(token)}?details=true`,
    signal,
  )
  return each(z.object({ jobs: z.unknown() }).parse(answer).jobs, Job)
})

export const isWorkableIntern = (job: WorkableJob) =>
  INTERN.test(job.title) || INTERN.test(job.employment_type ?? '')

export function workablePosting(job: WorkableJob, token: string, company: string): RawPosting {
  const places = (job.locations ?? []).map(({ city, region, country }) =>
    [city, region, country].filter(Boolean).join(', '),
  )
  return {
    key: `${token}/${job.shortcode}`,
    title: job.title.trim(),
    company,
    companyUrl: `https://apply.workable.com/${encodeURIComponent(token)}`,
    url: job.url,
    lines: linesOfHtml(job.description ?? ''),
    place: placeFrom(places, { mode: job.telecommuting ? 'remote' : undefined }),
    postedOn: day(job.published_on),
    closesOn: null,
  }
}

export const workable = boardSource({
  id: 'workable',
  name: 'Workable',
  home: 'https://www.workable.com',
  boards: boards.workable,
  jobs: workableJobs,
  isIntern: isWorkableIntern,
  posting: workablePosting,
})
