/** Invented answers in the format of each Source. No job and no company here is real. */
const year = new Date().getFullYear() + 2
const enrolled = 'You are currently enrolled in a degree.'

export const ashbyBoard = {
  apiVersion: '1',
  jobs: [
    {
      id: 'aaaa-1111',
      title: 'Backend Engineering Intern',
      employmentType: 'Intern',
      location: 'Bengaluru',
      secondaryLocations: [{ location: 'Pune' }],
      address: { postalAddress: { addressCountry: 'India' } },
      publishedAt: '2026-12-20T10:00:00.000+00:00',
      isListed: true,
      isRemote: false,
      workplaceType: 'Hybrid',
      jobUrl: 'https://jobs.ashbyhq.com/example/aaaa-1111',
      descriptionHtml: `<p>${enrolled}</p><ul><li>Open to students who graduate in ${year}.</li></ul>`,
    },
    {
      id: 'bbbb-2222',
      title: 'Software Engineer',
      employmentType: 'FullTime',
      location: 'Remote',
      jobUrl: 'https://jobs.ashbyhq.com/example/bbbb-2222',
      descriptionHtml: '<p>Five years of experience.</p>',
    },
    {
      id: 'cccc-3333',
      title: 'Hidden Software Intern',
      isListed: false,
      jobUrl: 'https://jobs.ashbyhq.com/example/cccc-3333',
    },
  ],
}

export const greenhouseBoard = {
  jobs: [
    {
      id: 4001,
      title: 'Data Engineering Intern',
      location: { name: 'Remote - India' },
      absolute_url: 'https://job-boards.greenhouse.io/example/jobs/4001',
      // Greenhouse sends HTML as text.
      content: `&lt;p&gt;${enrolled}&lt;/p&gt;&lt;p&gt;You know R&amp;amp;D work.&lt;/p&gt;`,
      first_published: '2026-12-11T09:00:00-05:00',
      application_deadline: null,
    },
    {
      id: 4002,
      title: 'Account Executive',
      location: { name: 'London' },
      absolute_url: 'https://job-boards.greenhouse.io/example/jobs/4002',
      content: '',
    },
  ],
}

export const leverBoard = [
  {
    id: 'dddd-4444',
    text: 'Security Engineer',
    categories: {
      location: 'Mumbai',
      allLocations: ['Mumbai', 'Delhi'],
      commitment: 'Internship',
    },
    country: 'IN',
    workplaceType: 'onsite',
    createdAt: Date.parse('2026-12-01T00:00:00Z'),
    hostedUrl: 'https://jobs.lever.co/example/dddd-4444',
    description: '<div>We protect shops.</div>',
    lists: [{ text: 'Who may apply', content: `<li>${enrolled}</li>` }],
    additional: '<div>We pay a stipend.</div>',
  },
]

export const workableBoard = {
  name: 'Example',
  jobs: [
    {
      shortcode: 'A1B2C3',
      title: 'Full Stack Developer Intern',
      employment_type: 'Full-time',
      telecommuting: true,
      locations: [{ country: 'India', city: 'Bengaluru', region: 'Karnataka' }],
      url: 'https://apply.workable.com/j/A1B2C3',
      published_on: '2026-12-05',
      description: `<p>${enrolled}</p>`,
    },
  ],
}

/** A job page as Workday makes it: plain text in the block for search engines. */
export const jobPage = (more: Record<string, unknown> = {}) =>
  `<!DOCTYPE html><html><head><script type="application/ld+json">${JSON.stringify({
    '@context': 'http://schema.org',
    '@type': 'JobPosting',
    title: 'Machine Learning Intern',
    description: `About us. ${enrolled} What you need * Python * Curiosity`,
    datePosted: '2026-12-25',
    validThrough: '2099-01-08',
    jobLocation: {
      '@type': 'Place',
      address: { addressCountry: 'India', addressLocality: 'IND Gurugram' },
    },
    ...more,
  })}</script></head><body><p>Do not read this.</p></body></html>`

export const PAGE = 'https://jll.wd1.myworkdayjobs.com/jllcareers/job/gurugram/ml-intern_REQ1'

export const dreamworkFile = {
  generatedAt: '2026-12-31T00:00:00Z',
  listings: [
    {
      title: 'Data Engineering Intern',
      company: 'Example',
      location: 'India',
      locationCountryCode: 'IN',
      remoteType: 'remote',
      postedAt: '2026-12-11T00:00:00.000Z',
      url: 'https://job-boards.greenhouse.io/example/jobs/4001',
    },
    {
      title: 'Software Intern, Chip Tools',
      company: 'Example Silicon',
      location: 'Hyderabad',
      locationCountryCode: 'IN',
      remoteType: 'onsite',
      postedAt: '2026-12-12T00:00:00.000Z',
      // Not a host that Patra reads.
      url: 'https://careers.example.com/jobs/77',
    },
    {
      title: 'Software Intern',
      company: 'Example Abroad',
      location: 'Austin, TX',
      url: 'https://careers.example.com/jobs/78',
    },
    {
      title: 'Sales Intern',
      company: 'Example Shop',
      location: 'India',
      url: 'https://careers.example.com/jobs/79',
    },
  ],
}

export const iitianFile = [
  {
    role: 'Machine Learning Intern',
    company: 'Example Research',
    url: PAGE,
    where: 'Gurugram',
    kind: 'Internship',
    deadline: '2099-03-01',
    who: 'The words of the list, not of the posting.',
  },
  {
    role: 'Software Engineer',
    company: 'Example Research',
    url: 'https://careers.example.com/jobs/80',
    where: 'Gurugram',
    kind: 'Full-time',
  },
]

export const dougalFile = {
  meta: {},
  internships: [
    {
      title: 'Robotics Software Intern',
      company: 'Example Robots',
      url: 'https://careers.example.com/jobs/81',
      posted: '2026-12-30',
      locs: ['Delft', 'Netherlands'],
      visa: 'offered',
    },
    {
      title: 'Cloud Intern',
      company: 'Example Sky',
      url: 'https://careers.example.com/jobs/82',
      posted: '2026-12-30',
      locs: ['Delft', 'Netherlands'],
      visa: 'not-offered',
    },
  ],
}

export const zshahFile = {
  one: {
    title: 'AI Research Intern',
    company: 'Example Minds',
    url: 'https://careers.example.com/jobs/83',
    location: 'Bengaluru, Karnataka, India',
    is_open: true,
    sponsorship: 'unknown',
    posted_at: '2026-12-29T00:00:00Z',
  },
  two: {
    title: 'AI Closed Intern',
    company: 'Example Minds',
    url: 'https://careers.example.com/jobs/84',
    location: 'India',
    is_open: false,
  },
}
