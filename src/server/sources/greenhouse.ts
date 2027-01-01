import { z } from 'zod'
import { placeFrom } from '../../lib/place.ts'
import { linesOfHtml } from '../../lib/text.ts'
import { boardSource, INTERN, shared } from './board.ts'
import boards from './boards.json' with { type: 'json' }
import { getJson } from './get.ts'
import { day, each, link, text, unescapeHtml } from './parse.ts'
import type { RawPosting } from './source.ts'

const Job = z.object({
  id: z.number(),
  title: z.string(),
  location: z.object({ name: text }).nullish(),
  absolute_url: link,
  /** HTML, sent as text. */
  content: text,
  first_published: text,
  application_deadline: text,
})
export type GreenhouseJob = z.infer<typeof Job>

/*
  One call with all texts. A light list and then one call for each internship would take
  more than 90 seconds at one request a second.
*/
export const greenhouseJobs = shared(async (token, signal) => {
  const answer = await getJson(
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true`,
    signal,
  )
  return each(z.object({ jobs: z.unknown() }).parse(answer).jobs, Job)
})

export const isGreenhouseIntern = (job: GreenhouseJob) => INTERN.test(job.title)

export function greenhousePosting(job: GreenhouseJob, token: string, company: string): RawPosting {
  return {
    key: `${token}/${job.id}`,
    title: job.title.trim(),
    company,
    companyUrl: `https://job-boards.greenhouse.io/${encodeURIComponent(token)}`,
    url: job.absolute_url,
    lines: linesOfHtml(unescapeHtml(job.content ?? '')),
    place: placeFrom([job.location?.name]),
    postedOn: day(job.first_published),
    closesOn: day(job.application_deadline),
  }
}

export const greenhouse = boardSource({
  id: 'greenhouse',
  name: 'Greenhouse',
  home: 'https://www.greenhouse.com',
  boards: boards.greenhouse,
  jobs: greenhouseJobs,
  isIntern: isGreenhouseIntern,
  posting: greenhousePosting,
})
