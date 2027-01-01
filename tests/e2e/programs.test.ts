import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

/** The dates of the programs get old, so each test fixes the day. */
async function openOn(page: Page, day: string, path = '/programs') {
  await page.clock.setFixedTime(new Date(`${day}T12:00:00`))
  await page.goto(path)
}

/** No accessibility error, no script error, nothing wider than the screen. */
async function expectSound(page: Page, errors: string[]) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
  expect(errors).toEqual([])
  const wider = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  )
  expect(wider).toBe(false)
}

function watch(page: Page) {
  const errors: string[] = []
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', error => errors.push(error.message))
  return errors
}

test('a student sees the line that decides, and tracks a program', async ({ page }) => {
  const errors = watch(page)
  await openOn(page, '2027-01-01', '/find')
  await page
    .getByRole('navigation', { name: 'Find' })
    .getByRole('link', { name: 'Programs' })
    .click()
  await page.getByLabel('Year you graduate').selectOption('2029')

  const mats = page.locator('.program').filter({ has: page.getByRole('heading', { name: 'MATS' }) })
  await expect(mats.getByText('9 days left. Closes on 10 January 2027.')).toBeVisible()
  await expect(mats.getByText('You can take it.')).toBeVisible()
  await expect(mats.locator('.take')).toContainText('18 years or older')
  await expect(mats.getByText('It can reject an application that an AI wrote.')).toBeVisible()
  await expect(mats.getByRole('link', { name: 'Open the program page' })).toHaveAttribute(
    'href',
    'https://www.matsprogram.org/faq',
  )
  await mats.getByText(/Lines from the official page, read on 1 January 2027/).click()
  await expect(mats.getByText('LLMs may not be used')).toBeVisible()
  // The nearest closing date comes first.
  await expect(page.locator('.program h2').first()).toHaveText('MATS')
  await expectSound(page, errors)

  await mats.getByRole('button', { name: 'Track it' }).click()
  await mats.getByRole('link', { name: 'In your list' }).click()
  await expect(page.getByRole('heading', { name: 'MATS' })).toBeVisible()
})

test('the groups and the kind choose what the list shows', async ({ page }) => {
  await openOn(page, '2027-01-01')
  await page.getByRole('radio', { name: /Opens next/ }).check()
  await expect(page.getByText('Opens on 15 March 2027.')).toBeVisible()
  await page.getByLabel('Kind of program').selectOption('government')
  await expect(page.getByText('No program of this kind is in this group.')).toBeVisible()
  await expect(page.getByRole('status')).toContainText('0 in this group.')
  await page.getByRole('radio', { name: /Any time/ }).check()
  await expect(
    page.getByRole('heading', { name: 'AICTE National Internship Portal' }),
  ).toBeVisible()
})

test('after the last day, the page shows no old date as a coming one', async ({ page }) => {
  await openOn(page, '2027-01-11')
  await page.getByRole('radio', { name: /Look again/ }).check()
  await expect(
    page.getByText(
      'The 2027 dates are over. It came back each year, so look again about December.',
    ),
  ).toBeVisible()
  await expect(page.getByText('Closes on 10 January 2027.')).toHaveCount(0)
})

test('each page of the guide opens, and its links inside the site work', async ({ page }) => {
  const errors = watch(page)
  await page.goto('/guide')
  const paths = await page
    .locator('main h2 a')
    .evaluateAll(links => links.map(link => link.getAttribute('href') ?? ''))
  expect(paths).toHaveLength(8)
  await expectSound(page, errors)
  const inside = new Set<string>()
  for (const path of paths) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /\.$/)
    await expect(page.getByRole('navigation', { name: 'Do this in Patra' })).toBeVisible()
    for (const link of await page.locator('main a[href^="/"]').all()) {
      inside.add((await link.getAttribute('href')) ?? '')
    }
    await expectSound(page, errors)
  }
  for (const path of inside) {
    expect((await page.request.get(path)).status(), path).toBe(200)
  }
})

test('the page of programs has no accessibility error in each group', async ({ page }) => {
  const errors = watch(page)
  await openOn(page, '2027-01-01')
  for (const name of [/Open now/, /Opens next/, /Any time/, /Look again/, /No dates/]) {
    await page.getByRole('radio', { name }).check()
    await expectSound(page, errors)
  }
})
