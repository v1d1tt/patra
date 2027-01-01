import { z } from 'zod'
import type { Place } from '../../lib/opening.ts'
import { placeFrom } from '../../lib/place.ts'
import { linesOfHtml, linesOfText } from '../../lib/text.ts'
import { boardSource, INTERN, shared } from './board.ts'
import boards from './boards.json' with { type: 'json' }
import { getJson } from './get.ts'
import { day, each, link, text } from './parse.ts'
import type { RawPosting } from './source.ts'

const Job = z.object({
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
export type LeverJob = z.infer<typeof Job>

const MODES: Record<string, Place['mode']> = {
  remote: 'remote',
  hybrid: 'hybrid',
  onsite: 'on site',
}

export const leverJobs = shared(async (token, signal) => {
  const answer = await getJson(
    `https://api.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`,
    signal,
  )
  return each(answer, Job)
})

export const isLeverIntern = (job: LeverJob) =>
  INTERN.test(job.text) || INTERN.test(job.categories?.commitment ?? '')

export function leverPosting(job: LeverJob, token: string, company: string): RawPosting {
  const where = job.categories
  return {
    key: `${token}/${job.id}`,
    title: job.text.trim(),
    company,
    companyUrl: `https://jobs.lever.co/${encodeURIComponent(token)}`,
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
      mode: MODES[job.workplaceType ?? ''],
      country: job.country,
    }),
    postedOn: day(job.createdAt),
    closesOn: null,
  }
}

export const lever = boardSource({
  id: 'lever',
  name: 'Lever',
  home: 'https://www.lever.co',
  boards: boards.lever,
  jobs: leverJobs,
  isIntern: isLeverIntern,
  posting: leverPosting,
})
