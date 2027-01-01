/** Invented postings in the format of the Himalayas API. No company here is real. */
const day = 86_400
const now = Math.floor(Date.now() / 1000)

const job = (title: string, companyName: string, description: string, more = {}) => {
  const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const guid = `https://himalayas.app/companies/${slug(companyName)}/jobs/${slug(title)}`
  return {
    title,
    companyName,
    companySlug: slug(companyName),
    employmentType: 'Intern',
    minSalary: null,
    maxSalary: null,
    salaryPeriod: null,
    currency: null,
    locationRestrictions: ['India'],
    description,
    pubDate: now - 3 * day,
    expiryDate: now + 40 * day,
    applicationLink: `${guid}?utm_source=api`,
    guid,
    ...more,
  }
}

const classOf = new Date().getFullYear() + 2

export const jobs = [
  job(
    'AI Engineering Intern',
    'Example Ledger',
    `<p>We build tools for accountants.</p><ul><li>Open to students who graduate in ${classOf - 1} or ${classOf}.</li><li>20 hours a week</li></ul>`,
    { minSalary: 20000, maxSalary: 30000, currency: 'INR', salaryPeriod: 'monthly' },
  ),
  job(
    'Machine Learning Intern',
    'Example Motors',
    `<p>Only for the ${classOf - 2} graduating batch.</p>`,
  ),
  job('Backend Intern', 'Example Cloud', '<p>We care about what you have built.</p>', {
    locationRestrictions: [],
  }),
  job('Sales Intern', 'Example Shop', '<p>You are currently enrolled in a degree.</p>'),
  ...Array.from({ length: 24 }, (_, n) =>
    job(`Software Intern ${n + 1}`, 'Example Works', '<p>Help our team ship.</p>'),
  ),
]

export function himalayasPage(page: number) {
  return { totalCount: jobs.length, jobs: jobs.slice((page - 1) * 20, page * 20) }
}
