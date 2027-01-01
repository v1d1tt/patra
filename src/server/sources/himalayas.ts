import { z } from 'zod'
import { linesOfHtml } from '../../lib/html.ts'
import type { Fact, Place } from '../../lib/opening.ts'
import { each, link, text } from '../../lib/parse.ts'
import { getJson } from './get.ts'
import type { RawPosting, Source } from './source.ts'

const HOME = 'https://himalayas.app'
const API = `${HOME}/jobs/api/search`
/** 20 on a page. India had 9 pages on 1 January 2027, the world had 2. */
const MOST_PAGES = 40
/** Internships that are open to India, and internships that are open to anyone. */
const SEARCHES: Record<string, string>[] = [{ country: 'India' }, { worldwide: 'true' }]
/** Work paid by the task, to train AI models. It is not an internship. */
const PAID_BY_TASK =
  /\b(ai (trainer|tutor|training)|train(ing)? (ai|llm)\w*|annotat\w*|data label\w*|rater|evaluator)\b|\bexpert\b(?!.*\bintern)/i

const Job = z.object({
  title: z.string(),
  companyName: z.string(),
  companySlug: z.string(),
  employmentType: z.string(),
  minSalary: z.number().nullish(),
  maxSalary: z.number().nullish(),
  salaryPeriod: text,
  currency: text,
  locationRestrictions: z.array(z.string()),
  description: z.string(),
  pubDate: z.union([z.number(), z.string()]),
  expiryDate: z.union([z.number(), z.string()]).nullish(),
  applicationLink: link,
  guid: link,
})
type Job = z.infer<typeof Job>

const Page = z.object({ totalCount: z.number(), jobs: z.array(z.unknown()) })

const day = (seconds: number | string | null | undefined) => {
  const time = Number(seconds) * 1000
  return time > 0 ? new Date(time).toISOString().slice(0, 10) : null
}

/** All work on Himalayas is remote. No country means that it is open to the world. */
function placeOf(countries: string[]): Fact<Place> {
  return {
    value: { mode: 'remote', countries, cities: [] },
    line: `Open to: ${countries.length ? countries.join(', ') : 'anywhere in the world'}`,
  }
}

function payOf(job: Job): RawPosting['pay'] {
  if (!job.maxSalary) return undefined
  const amount = [job.minSalary, job.maxSalary].filter(Boolean).join(' to ')
  return {
    value: 'paid',
    line: `Salary: ${job.currency ?? ''} ${amount} ${job.salaryPeriod ?? ''}`.trim(),
  }
}

function toPosting(job: Job): RawPosting {
  return {
    key: new URL(job.guid).pathname,
    title: job.title.trim(),
    company: job.companyName.trim(),
    companyUrl: `${HOME}/companies/${encodeURIComponent(job.companySlug)}`,
    url: job.applicationLink,
    lines: linesOfHtml(job.description),
    place: placeOf(job.locationRestrictions),
    pay: payOf(job),
    postedOn: day(job.pubDate),
    closesOn: day(job.expiryDate),
  }
}

/** The public API of Himalayas. Its terms: name Himalayas as the source and keep its links. */
export const himalayas: Source = {
  id: 'himalayas',
  name: 'Himalayas',
  home: HOME,
  async *read(signal) {
    const known = new Set<string>()
    for (const search of SEARCHES) {
      let seen = 0
      for (let page = 1; page <= MOST_PAGES; page++) {
        const query = new URLSearchParams({
          employment_type: 'Intern',
          ...search,
          page: String(page),
        })
        const { jobs, totalCount } = Page.parse(await getJson(`${API}?${query}`, signal))
        yield each(jobs, Job)
          .filter(job => job.employmentType === 'Intern' && !PAID_BY_TASK.test(job.title))
          .filter(job => !known.has(job.guid) && known.add(job.guid))
          .map(toPosting)
        seen += jobs.length
        if (jobs.length === 0 || seen >= totalCount) break
      }
    }
  },
}
