import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

const graduates = String(new Date().getFullYear() + 2)

/** Each request to another site, with its headers. A test answers the ones that it expects. */
const away: { url: string; headers: Record<string, string> }[] = []

test.beforeEach(({ page, baseURL }) => {
  away.length = 0
  page.on('request', request => {
    if (!request.url().startsWith(baseURL as string) && !request.url().startsWith('data:')) {
      away.push({ url: request.url(), headers: request.headers() })
    }
  })
})

async function check(page: Page, posting: string) {
  await page.getByLabel('The posting, or a link to it').fill(posting)
  await page.getByRole('button', { name: 'Check it' }).click()
}

const trap = `Hiring software interns
A fast growing startup needs you.
Open to students who graduate in ${graduates}.
Location: Remote, India
Registration fee: Rs 499
Send your resume to quill.hr@gmail.com
<img src=x onerror=alert(1)>`

const honest = `Software Intern
Quillbase is hiring interns.
Location: Pune, India
Open to students who graduate in ${graduates}.
This is a paid internship. We never ask for a fee.
Apply: https://quillbase.dev/jobs/4`

test('a pasted posting shows its lines, the Verdict and the signs of a trap', async ({ page }) => {
  await page.goto('/check')
  await page.getByLabel('Year you graduate').selectOption(graduates)
  await check(page, trap)

  await expect(page.getByText('Checked. 3 signs of a trap. You can take it.')).toBeVisible()
  const found = page.locator('.found')
  // The signs stand directly under the title, before the Verdict and the Facts.
  await expect(found.locator('h3')).toHaveText(['Signs of a trap', 'What the posting says'])
  await expect(found.locator('h2 + h3')).toHaveText('Signs of a trap')
  const top = async (part: string) => (await found.locator(part).boundingBox())?.y ?? 0
  expect(await top('.signs')).toBeLessThan(await top('.verdict'))
  await expect(found.locator('.take')).toHaveText(`Open to students who graduate in ${graduates}.`)
  await expect(found.locator('.facts')).toContainText('Location: Remote, India')
  await expect(found.locator('.signs li')).toHaveCount(3)
  await expect(found.locator('.signs')).toContainText('Registration fee: Rs 499')
  await expect(found.locator('.signs')).toContainText('Do not pay.')
  await expect(found.locator('.signs')).toContainText('quill.hr@gmail.com')
  await expect(found.locator('.signs')).toContainText('A fast growing startup needs you.')
  await expect(found.getByRole('link', { name: 'Read about traps' })).toHaveAttribute(
    'href',
    '/guide/traps',
  )
  await expect(page.getByText(/safe/i)).toHaveCount(0)
  await expect(page.locator('.found img')).toHaveCount(0)
  // A text is read in the browser: no site is asked.
  expect(away).toEqual([])

  // The Verdict follows the Profile at once.
  await page.getByLabel('Year you graduate').selectOption(String(Number(graduates) + 1))
  await expect(found.getByText('You cannot take it.')).toBeVisible()
})

test('the short answer changes with the year of the student and with the company', async ({
  page,
}) => {
  await page.goto('/check')
  await page.getByLabel('Year you graduate').selectOption(graduates)
  await check(page, trap)
  await expect(page.getByText('Checked. 3 signs of a trap. You can take it.')).toBeVisible()
  await page.getByLabel('Year you graduate').selectOption(String(Number(graduates) + 1))
  await expect(page.getByText('Checked. 3 signs of a trap. You cannot take it.')).toBeVisible()
  await page.getByLabel('Company').fill('Quillbase')
  await expect(page.getByText('Checked. 2 signs of a trap. You cannot take it.')).toBeVisible()
})

test('an honest posting has no sign, and can go to Track and to Write', async ({ page }) => {
  await page.goto('/check')
  await check(page, honest)
  await expect(page.getByText('No sign of these traps in the text.')).toBeVisible()
  await expect(page.getByText(/^Checked\. (You can take it|Ask first)\.$/)).toBeVisible()
  await expect(page.getByText('To write to them, type the name')).toBeVisible()
  await page.getByLabel('Company').fill('Quillbase')
  await page.getByLabel('Title of the opening').fill('Software Intern')

  await page.getByRole('button', { name: 'Track it' }).click()
  await expect(page.locator('.found').getByRole('link', { name: 'In your list' })).toBeVisible()
  await page.getByRole('button', { name: 'Write to them' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('at Quillbase')
  await page.goto('/track')
  await expect(page.getByRole('heading', { name: 'Software Intern' })).toBeVisible()
})

test('a posting without a link can be tracked after the Student adds the link', async ({
  page,
}) => {
  await page.goto('/check')
  await check(page, 'Quillbase is hiring interns. Send your resume to jobs@quillbase.dev')
  await expect(page.getByRole('button', { name: 'Track it' })).toHaveCount(0)
  const field = page.getByLabel('Add the link of the posting to track it.')
  await field.fill('javascript:alert(1)')
  await expect(page.getByText('This is not a full link.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Track it' })).toHaveCount(0)
  await field.fill('quillbase.dev/jobs/9')
  await page.getByRole('button', { name: 'Track it' }).click()
  await expect(page.locator('.found').getByRole('link', { name: 'In your list' })).toBeVisible()
  await page.goto('/track')
  await expect(page.getByRole('link', { name: 'Open the posting' })).toHaveAttribute(
    'href',
    'https://quillbase.dev/jobs/9',
  )
})

const job = { description: '<p>Open to students who graduate in 2030.</p>' }

const boards = [
  {
    link: 'https://job-boards.greenhouse.io/quillbase/jobs/4411',
    asks: 'https://boards-api.greenhouse.io/v1/boards/quillbase/jobs/4411',
    answer: {
      id: 4411,
      title: 'Data Intern',
      company_name: 'Quillbase Labs',
      location: { name: 'Bengaluru, India' },
      absolute_url: 'https://job-boards.greenhouse.io/quillbase/jobs/4411',
      content: '&lt;p&gt;Open to students who graduate in 2030.&lt;/p&gt;',
    },
    company: 'Quillbase Labs',
  },
  {
    link: 'https://jobs.lever.co/quillbase/9f-1c',
    asks: 'https://api.lever.co/v0/postings/quillbase/9f-1c',
    answer: {
      id: '9f-1c',
      text: 'Data Intern',
      hostedUrl: 'https://jobs.lever.co/quillbase/9f-1c',
      ...job,
    },
    company: 'Quillbase',
  },
  {
    link: 'jobs.ashbyhq.com/quillbase/ab-12',
    asks: 'https://api.ashbyhq.com/posting-api/job-board/quillbase',
    answer: {
      jobs: [
        {
          id: 'ab-12',
          title: 'Data Intern',
          jobUrl: 'https://jobs.ashbyhq.com/quillbase/ab-12',
          descriptionHtml: job.description,
        },
      ],
    },
    company: 'Quillbase',
  },
  {
    link: 'https://apply.workable.com/quillbase/j/AB12CD/',
    asks: 'https://apply.workable.com/api/v1/widget/accounts/quillbase?details=true',
    answer: {
      name: 'Quillbase Labs',
      jobs: [
        {
          shortcode: 'AB12CD',
          title: 'Data Intern',
          url: 'https://apply.workable.com/j/AB12CD',
          ...job,
        },
      ],
    },
    company: 'Quillbase Labs',
  },
]

for (const { link, asks, answer, company } of boards) {
  test(`a link is read from the board: ${link}`, async ({ page }) => {
    await page.route(asks, route => route.fulfill({ json: answer }))
    await page.goto('/check')
    await check(page, link)
    await expect(page.locator('.found').getByRole('heading', { level: 2 })).toHaveText(
      'Data Intern',
    )
    await expect(page.getByLabel('Company')).toHaveValue(company)
    await expect(page.getByLabel('Title of the opening')).toHaveValue('Data Intern')
    await expect(page.locator('.found .facts')).toContainText('graduate in 2030')
    expect(away.map(({ url }) => url)).toEqual([asks])

    // A new text does not keep the names of the old link.
    await page.getByLabel('The posting, or a link to it').fill('Another posting')
    await expect(page.getByLabel('Company')).toHaveValue('')

    // The Student can change the name, and the result shows the new one.
    await check(page, link)
    // The answer fills the field too, so it must be there before the Student types.
    await expect(page.locator('.found')).toBeVisible()
    await page.getByLabel('Company').fill('Quill and Base')
    await expect(page.locator('.found .quiet').first()).toHaveText('Quill and Base')
  })
}

test('a job that the company took down, and a site that Patra does not open', async ({
  page,
  errors,
}) => {
  errors.expect(/404 \(Not Found\) https:\/\/api\.lever\.co/)
  await page.route('https://api.lever.co/**', route => route.fulfill({ status: 404, json: {} }))
  await page.goto('/check')
  await check(page, 'https://jobs.lever.co/quillbase/gone-1')
  await expect(page.getByText('The company no longer offers this opening.')).toBeVisible()

  away.length = 0
  await check(page, 'https://quillbase.dev/careers/intern')
  await expect(page.getByText('Patra cannot open this site. Copy the text')).toBeVisible()
  await expect(page.getByText('paste it here.')).toBeVisible()
  expect(away).toEqual([])

  await check(page, 'https://apply.workable.com/j/A77CD637AC')
  await expect(page.getByText('This short link does not name the company')).toBeVisible()
  await expect(page.getByText('copy the address from the address bar')).toBeVisible()
  expect(away).toEqual([])
})

const KEY = 'tf-invented-key-1234'

test('with a saved key, TinyFish reads another site, but not one that forbids it', async ({
  page,
}) => {
  await page.addInitScript(key => localStorage.setItem('patra.tinyfish-key', key), KEY)
  await page.route('https://api.fetch.tinyfish.ai/**', route =>
    route.fulfill({
      json: {
        results: [
          {
            url: 'https://quillbase.dev/careers/intern',
            title: 'Software Intern at Quillbase',
            text: '<p>Open to students who graduate in 2030.</p><script>alert(1)</script>',
          },
        ],
        errors: [],
      },
    }),
  )
  await page.goto('/check')
  await check(page, 'https://www.linkedin.com/jobs/view/1')
  await expect(page.getByText('This site does not let a tool read it.')).toBeVisible()
  expect(away).toEqual([])

  await check(page, 'https://quillbase.dev/careers/intern')
  await expect(page.locator('.found .facts')).toContainText('graduate in 2030')
  expect(away.map(({ url }) => url)).toEqual(['https://api.fetch.tinyfish.ai/'])
  expect(away[0]?.headers['x-api-key']).toBe(KEY)
})

test('the page works with the keyboard, at 375 px, and passes axe', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/check')
  await page.getByLabel('The posting, or a link to it').fill(trap)
  await page.getByLabel('Title of the opening').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.found .signs li')).toHaveCount(3)
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
  const wider = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  expect(wider).toBe(false)
  for (const input of await page.locator('input, textarea').all()) {
    const size = await input.evaluate(node => Number.parseFloat(getComputedStyle(node).fontSize))
    expect(size).toBeGreaterThanOrEqual(16)
  }
})

test('a link that the Shared List has shows that Opening and its lines, and asks no site', async ({
  page,
}) => {
  const line = 'Open to students who graduate in 2030.'
  const listed = (url: string, read: boolean) => ({
    id: url,
    title: read ? 'Vision Intern' : 'Audio Intern',
    company: 'Quillbase',
    companyUrl: null,
    url,
    source: 'workable',
    work: ['ai'],
    postedOn: null,
    closesOn: null,
    facts: read ? { batch: { value: [2030, 2030], line } } : {},
    read,
  })
  // A short link of Workable, and a site that forbids tools.
  const openings = [
    listed('https://apply.workable.com/j/A77CD637AC', true),
    listed('https://www.linkedin.com/jobs/view/7', false),
  ]
  await page.route('/api/openings', route => route.fulfill({ json: { openings, sources: [] } }))
  await page.goto('/check')

  await check(page, 'https://apply.workable.com/j/A77CD637AC/')
  const found = page.locator('.found')
  await expect(found.getByRole('heading', { level: 2 })).toHaveText('Vision Intern')
  await expect(found.locator('.facts')).toContainText(line)
  await expect(found).toContainText('did not look for signs of a trap')
  await expect(found).not.toContainText('No sign of these traps')
  await expect(page.getByLabel('Company')).toHaveValue('Quillbase')

  await check(page, 'https://www.linkedin.com/jobs/view/7?trk=x')
  await expect(found.getByRole('heading', { level: 2 })).toHaveText('Audio Intern')
  await expect(found).toContainText('Patra did not read the full text.')
  expect(away).toEqual([])
})
