import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

const graduates = String(new Date().getFullYear() + 2)

/** One worker may have asked for the Refresh already. Then the list is there. */
async function fillList(page: Page) {
  await page.goto('/find')
  await expect(page.getByText(/openings from Himalayas/)).toBeVisible()
  const look = page.getByRole('button', { name: 'Look for new openings' })
  if (await look.isVisible()) await look.click()
  await expect(page.getByText(/You can look again at/)).toBeVisible()
}

test('a student asks for openings, sees the line that decides, and tracks one', async ({
  page,
}) => {
  await fillList(page)
  await page.getByLabel('Year you graduate').selectOption(graduates)

  const first = page.locator('.opening').first()
  await expect(first.getByRole('heading')).toHaveText('AI Engineering Intern')
  await expect(first.locator('.take')).toContainText('Open to students who graduate in')
  await expect(first.getByText('You can take it.')).toBeVisible()
  await expect(first.getByRole('link', { name: 'Open on Himalayas' })).toHaveAttribute(
    'href',
    /^https:\/\/himalayas\.app\/companies\/example-ledger\//,
  )

  await page.getByRole('radio', { name: /You cannot/ }).check()
  await expect(page.locator('.cannot')).toHaveText(/Only for the \d+ graduating batch\./)

  await page.getByRole('radio', { name: /Ask first/ }).check()
  await expect(page.getByText('It does not say.').first()).toBeVisible()
  await expect(page.getByText('Sales Intern')).toHaveCount(0)
  await expect(page.locator('.opening')).toHaveCount(25)

  await page.getByRole('radio', { name: /^You can \d/ }).check()
  await first.getByRole('button', { name: 'Track it' }).click()
  await first.getByRole('link', { name: 'In your list' }).click()
  await expect(page.getByRole('heading', { name: 'AI Engineering Intern' })).toBeVisible()
  await page.getByLabel(/State of AI Engineering Intern/).selectOption('Sent')
  await page.reload()
  await expect(page.getByLabel(/State of AI Engineering Intern/)).toHaveValue('applied')
})

test('a letter about an opening asks what its posting leaves open', async ({ page }) => {
  await fillList(page)
  await page.getByLabel('Year you graduate').selectOption(graduates)
  await page.getByRole('radio', { name: /Ask first/ }).check()
  const opening = page.locator('.opening').first()
  const title = (await opening.getByRole('heading').textContent()) ?? ''
  await opening.getByRole('button', { name: 'Write to them' }).click()

  await page.getByLabel(/Say it in one sentence/).fill('your docs show the page of 2024 first')
  await page.getByLabel('The link that shows it').fill('https://example.dev/old-page')
  await page.getByRole('button', { name: 'Use this Hook' }).click()
  const text = page.getByLabel('Text of the Email')
  await expect(text).toHaveValue(/About the .+ role: .+\?/)
  expect(await text.inputValue()).toContain(`About the ${title} role: `)
})

test('a second look within four hours does not read the source again', async ({ page }) => {
  await fillList(page)
  const answer = await page.request.post('/api/refresh')
  expect(await answer.text()).toBe('{"source":"himalayas","state":"rests"}\n')
})

test('a visitor who comes during a read gets the new list without a reload', async ({ page }) => {
  await fillList(page)
  const full = await (await page.request.get('/api/openings')).json()
  const source = { ...full.sources[0], readAt: null, reading: true }
  await page.route('/api/openings', route =>
    route.fulfill({ json: { openings: [], sources: [source] } }),
  )
  await page.reload()
  await expect(page.getByText('The first read runs now.')).toBeVisible()
  await expect(page.locator('.opening').first()).toBeVisible()
})

test('the page says so when the list does not load', async ({ page }) => {
  await page.route('/api/openings', route => route.fulfill({ status: 500 }))
  await page.goto('/find')
  await expect(page.getByText('The list did not load.')).toBeVisible()
  await page.unroute('/api/openings')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText(/openings from Himalayas/)).toBeVisible()
})

for (const path of ['/', '/find', '/write', '/track', '/you', '/guide', '/no-such-page']) {
  test(`no accessibility or script error on ${path}`, async ({ page }) => {
    const errors: string[] = []
    page.on('console', message => {
      const missingPage = message.text().includes('404')
      if (message.type() === 'error' && !missingPage) errors.push(message.text())
    })
    page.on('pageerror', error => errors.push(error.message))
    if (path === '/find') await fillList(page)
    else await page.goto(path)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
    expect(errors).toEqual([])
    const wider = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(wider).toBe(false)
  })
}
