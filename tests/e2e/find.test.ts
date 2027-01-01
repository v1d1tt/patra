import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

const graduates = String(new Date().getFullYear() + 2)

/** One worker may have asked for the Refresh already. Then the list is there. */
async function fillList(page: Page) {
  await page.goto('/find')
  await expect(page.getByText(/openings from 9 sources/)).toBeVisible()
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
  const steps = (await answer.text()).trim().split('\n')
  expect(steps).toHaveLength(9)
  for (const step of steps) expect(JSON.parse(step).state).toBe('rests')
})

test('an opening from a list that Patra could not read says what it has', async ({ page }) => {
  await fillList(page)
  await page.getByLabel('Year you graduate').selectOption(graduates)
  await page.getByRole('radio', { name: /Ask first/ }).check()
  await page.getByRole('button', { name: /^Show \d+ more/ }).click()
  const unread = page.locator('.opening', { hasText: 'Software Intern, Chip Tools' })
  await expect(unread).toContainText('Patra has only the title and the place.')
  await expect(unread).not.toContainText('It does not say')
  await expect(unread.getByRole('link', { name: 'Open the posting' })).toHaveAttribute(
    'href',
    'https://careers.example.com/jobs/77',
  )
  // The text of a job page is read: it says who may apply.
  const read = page.locator('.opening', { hasText: 'Machine Learning Intern' }).filter({
    hasText: 'Example Research',
  })
  await page.getByRole('radio', { name: /^You can \d/ }).check()
  await expect(read).toContainText('You are currently enrolled in a degree.')
})

test('the page names each source, and the license that asks for credit', async ({ page }) => {
  await fillList(page)
  await page.getByText('Sources', { exact: true }).click()
  const sources = page.locator('.sources li')
  await expect(sources).toHaveCount(9)
  await expect(sources.filter({ hasText: 'Himalayas' }).getByRole('link')).toHaveAttribute(
    'href',
    'https://himalayas.app',
  )
  await expect(
    sources.filter({ hasText: 'Dougal Paw list' }).getByRole('link', { name: 'CC BY 4.0' }),
  ).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/')
  await expect(sources.filter({ hasText: 'Greenhouse' })).toContainText('Read ')
  await expect(sources.filter({ hasText: 'Lever' })).toContainText('Not read yet.')
})

test('one short sentence says how the read goes and what it brought', async ({ page }) => {
  await fillList(page)
  const full = await (await page.request.get('/api/openings')).json()
  const source = { readAt: null, nextAt: null, reading: false }
  const empty = {
    openings: [],
    sources: full.sources.map((one: object) => ({ ...one, ...source })),
  }
  const steps = [
    { source: 'himalayas', state: 'done', open: 100, fresh: 3 },
    { source: 'ashby', state: 'reading', seen: 40 },
    { source: 'lever', state: 'failed' },
    { source: 'greenhouse', state: 'rests' },
  ]
  let release = () => {}
  const held = new Promise<void>(done => {
    release = done
  })
  await page.route('/api/openings', route => route.fulfill({ json: empty }))
  await page.route('/api/openings?after=*', async route => {
    await held
    await route.fulfill({ json: full })
  })
  await page.route('/api/refresh', route =>
    route.fulfill({ body: steps.map(step => `${JSON.stringify(step)}\n`).join('') }),
  )
  await page.reload()
  await page.getByRole('button', { name: 'Look for new openings' }).click()
  await expect(page.getByText('Read 3 of 9 sources, 140 postings.')).toBeVisible()
  release()
  await expect(
    page.getByText(
      `${full.openings.length} new openings. Lever did not answer, its old openings stay.`,
    ),
  ).toBeVisible()
})

test('the button while somebody else reads gets the new list when that read ends', async ({
  page,
}) => {
  await fillList(page)
  const full = await (await page.request.get('/api/openings')).json()
  const as = (more: object) => full.sources.map((one: object) => ({ ...one, ...more }))
  const old = { openings: [], sources: as({ readAt: null, nextAt: null, reading: false }) }
  let asked = 0
  await page.route('/api/openings', route => route.fulfill({ json: old }))
  await page.route('/api/openings?after=*', route =>
    route.fulfill({
      json: asked++ === 0 ? { openings: [], sources: as({ reading: true }) } : full,
    }),
  )
  await page.route('/api/refresh', route =>
    route.fulfill({ body: '{"source":"himalayas","state":"rests"}\n' }),
  )
  await page.reload()
  await page.getByRole('button', { name: 'Look for new openings' }).click()
  await expect(page.getByText(`${full.openings.length} new openings.`)).toBeVisible()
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

test('a read that breaks off still shows what the server saved', async ({ page, errors }) => {
  errors.expect(/ERR_FAILED/)
  const source = { id: 'a', name: 'A', home: 'https://a.example', license: null, nextAt: null }
  const empty = { openings: [], sources: [{ ...source, readAt: null, reading: false }] }
  const read = {
    openings: [],
    sources: [{ ...source, readAt: new Date().toISOString(), reading: false }],
  }
  await page.route('/api/openings', route => route.fulfill({ json: empty }))
  await page.route('/api/openings?after=*', route => route.fulfill({ json: read }))
  await page.route('/api/refresh', route => route.abort())
  await page.goto('/find')
  await expect(page.getByText('Not read yet.').first()).toBeVisible()
  await page.getByRole('button', { name: 'Look for new openings' }).click()
  await expect(page.getByText('The read stopped. Try again in a minute.')).toBeVisible()
  await expect(page.getByText(/0 openings from 1 sources\. Read /)).toBeVisible()
})

test('the page says so when the list does not load', async ({ page, errors }) => {
  errors.expect(/500 \(Internal Server Error\) \S+\/api\/openings/)
  await page.route('/api/openings', route => route.fulfill({ status: 500 }))
  await page.goto('/find')
  await expect(page.getByText('The list did not load.')).toBeVisible()
  await page.unroute('/api/openings')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText(/openings from 9 sources/)).toBeVisible()
})

for (const path of ['/', '/find', '/write', '/track', '/you', '/guide', '/no-such-page']) {
  test(`no accessibility or script error on ${path}`, async ({ page, errors }) => {
    if (path === '/no-such-page') errors.expect(/404 \(Not Found\) \S+\/no-such-page/)
    if (path === '/find') await fillList(page)
    else await page.goto(path)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
    const wider = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(wider).toBe(false)
  })
}
