import type { Fact, Place } from '../../lib/opening.ts'
import { linesOfHtml } from '../../lib/text.ts'
import { getJson } from './get.ts'
import type { RawPosting, Source } from './source.ts'

const HOME = 'https://himalayas.app'
const API = process.env.HIMALAYAS_URL ?? `${HOME}/jobs/api/search`
/** 20 on a page. India had 9 pages on 1 January 2027. */
const MOST_PAGES = 40

interface Job {
  title: string
  companyName: string
  companySlug: string
  employmentType: string
  minSalary: number | null
  maxSalary: number | null
  salaryPeriod: string | null
  currency: string | null
  locationRestrictions: string[]
  description: string
  pubDate: number | string
  expiryDate: number | string
  applicationLink: string
  guid: string
}

interface Page {
  totalCount: number
  jobs: Job[]
}

const day = (seconds: number | string) => {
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
    companyUrl: `${HOME}/companies/${job.companySlug}`,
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
    let seen = 0
    for (let page = 1; page <= MOST_PAGES; page++) {
      const query = new URLSearchParams({
        employment_type: 'Intern',
        country: 'India',
        page: String(page),
      })
      const { jobs, totalCount } = await getJson<Page>(`${API}?${query}`, signal)
      yield jobs.filter(job => job.employmentType === 'Intern').map(toPosting)
      seen += jobs.length
      if (jobs.length === 0 || seen >= totalCount) return
    }
  },
}
