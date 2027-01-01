import { gzipSync } from 'node:zlib'
import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

const now = new Date().getFullYear()
const at = (ahead: number) => String(now + ahead)

// The page breaks no rule of its own security policy, and it logs no error.
const errors: string[] = []
test.beforeEach(({ page }) => {
  errors.length = 0
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
})
test.afterEach(() => expect(errors).toEqual([]))

/** Open the start page, and wait until each part of it reacts. */
async function open(page: Page) {
  await page.goto('/')
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
}

const yearIn = (page: Page, section: string) =>
  page.locator(section).getByLabel('Year you graduate')
const card = (page: Page, company: string) =>
  page.locator('.postings > li').filter({ hasText: company })
const stored = (page: Page) => page.evaluate(() => localStorage.getItem('patra.vault'))

test('a change of the year changes the Verdicts at once, and says so', async ({ page }) => {
  await open(page)
  const said = page.locator('.shown [aria-live="polite"]')
  const tidemark = card(page, 'Tidemark')
  const line = tidemark.getByText('Open to students who graduate in 2027 or 2028.')

  await yearIn(page, '.decides').selectOption('2029')
  await expect(tidemark.locator('.answer')).toHaveText(
    'You cannot take it. It is not for the 2029 batch.',
  )
  await expect(line).toHaveClass('run cannot')
  await expect(said).toContainText('Tidemark: You cannot take it.')

  await yearIn(page, '.decides').selectOption('2028')
  await expect(tidemark.locator('.answer')).toHaveText('You can take it.')
  await expect(line).toHaveClass('run take')
  await expect(said).toHaveText(
    'Quillbase: You can take it. Tidemark: You can take it. Norrsken Labs: Ask first.',
  )
  await expect(card(page, 'Quillbase').locator('.take')).toHaveText(
    'You are studying computer science or a related field.',
  )
  const norrsken = card(page, 'Norrsken Labs')
  await expect(norrsken.locator('.missing')).toHaveCount(1)
  await expect(norrsken.locator('.to-ask')).toHaveText(
    'Ask them: ‘Do you take students who graduate in 2028?’',
  )
  // One year for all sentences of the page, and nothing is kept before the button.
  await expect(yearIn(page, '.hero')).toHaveValue('2028')
  await expect(yearIn(page, '.again')).toHaveValue('2028')
  expect(await stored(page)).toBeNull()
})

for (const section of ['.hero', '.again']) {
  test(`the button in ${section} keeps the year and brings it to Find`, async ({ page }) => {
    await open(page)
    await expect(yearIn(page, section)).toHaveValue(at(2))
    await yearIn(page, section).selectOption(at(3))
    await page.locator(section).getByRole('link', { name: 'Show what I can take' }).click()
    await expect(page).toHaveURL('/find')
    await expect(page.getByLabel('Year you graduate')).toHaveValue(at(3))
  })
}

test('the keyboard goes from the year to the button, and Enter opens Find', async ({ page }) => {
  await open(page)
  await yearIn(page, '.hero').focus()
  await page.keyboard.press('Tab')
  await expect(page.locator('.hero').getByRole('link')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL('/find')
  // The button alone also keeps the year that it shows.
  await expect(page.getByLabel('Year you graduate')).toHaveValue(at(2))
})

test('a browser with another year than the build shows one Verdict, not two', async ({ page }) => {
  // The page in the file has the year of the build. This browser is in 2026: it starts at 2028.
  await page.clock.setFixedTime(new Date('2026-06-01T12:00:00Z'))
  await open(page)
  await expect(yearIn(page, '.decides')).toHaveValue('2028')
  const tidemark = card(page, 'Tidemark')
  await expect(tidemark.locator('.answer')).toHaveText('You can take it.')
  await expect(tidemark.locator('.run')).toHaveClass('run take')
})

test('the year of the Profile stands in the sentences', async ({ page }) => {
  await page.addInitScript(
    year => localStorage.setItem('patra.vault', `{"profile":{"graduates":${year}}}`),
    now + 1,
  )
  await open(page)
  for (const section of ['.hero', '.decides', '.again']) {
    await expect(yearIn(page, section)).toHaveValue(at(1))
  }
})

test('the page says what the brief says, and marks the letter', async ({ page }) => {
  await open(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Find the internships you can take. Then write the letter that gets an answer.',
  )
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'One line decides.',
    'Write what only they can get.',
    'What Patra does not do.',
  ])
  await expect(page.getByText('These postings are invented.')).toBeVisible()
  await expect(page.locator('.mail .take')).toHaveText(
    'A search for rate limit in the Quillbase docs shows the 2024 page first.',
  )
  await expect(page.locator('.mail .cannot')).toHaveText([
    'I came across your company and love your innovative work.',
    'I am a passionate and hard-working student.',
  ])
  await expect(page.locator('.mail .why')).toHaveText([
    'Struck out. Fits any company',
    'Marked. Only Quillbase',
    'Struck out. Anyone says this',
  ])
  await expect(page.locator('.never .cannot')).toHaveCount(4)
  await expect(page.getByRole('link', { name: 'Write a letter' })).toHaveAttribute('href', '/write')
  await expect(page.getByRole('link', { name: 'Check it.' })).toHaveAttribute('href', '/check')
})

test('without JavaScript the text and the links are there', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: baseURL as string })
  const page = await context.newPage()
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  for (const link of await page.getByRole('link', { name: 'Show what I can take' }).all()) {
    await expect(link).toHaveAttribute('href', '/find')
  }
  await expect(card(page, 'Tidemark').locator('.answer')).toContainText('You cannot take it.')
  await expect(page.getByText('Hi Maya,')).toBeVisible()
  await page.locator('.hero').getByRole('link').click()
  await expect(page).toHaveURL('/find')
  await context.close()
})

test('with reduced motion each thing stands in its final state', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  // Both words, one above the other.
  const above = await page.locator('.hang.was').boundingBox()
  const below = await page.locator('.hang.is').boundingBox()
  expect(below?.y).toBeGreaterThan((above?.y ?? 0) + (above?.height ?? 0))
  await expect(page.getByText('पात्र: the one who may.')).toBeVisible()
  await expect(page.getByText('पत्र: a letter.')).toBeVisible()
})

/** Scroll so that the top of an element stands at a part of the screen height. */
const scrollTo = (page: Page, selector: string, part: number) =>
  page.evaluate(
    ([selector, part]) => {
      const top = document.querySelector(selector as string)?.getBoundingClientRect().top ?? 0
      window.scrollTo(0, scrollY + top - (part as number) * innerHeight)
    },
    [selector, part] as const,
  )

const moved = (page: Page, selector: string) =>
  page.locator(selector).evaluate(element => new DOMMatrix(getComputedStyle(element).transform).e)
const dropped = (page: Page) =>
  page.locator('.stem').evaluate(element => new DOMMatrix(getComputedStyle(element).transform).f)
const opacity = (page: Page, selector: string) =>
  page.locator(selector).evaluate(element => getComputedStyle(element).opacity)

test('the scroll takes the stroke out of the word', async ({ page }) => {
  await open(page)
  await scrollTo(page, '.stroke', 0)
  await expect.poll(() => dropped(page)).toBe(0)
  await expect(page.locator('.stem')).toBeInViewport()
  expect(await moved(page, '.was .tra')).toBe(0)
  expect(await opacity(page, '.means.was')).toBe('1')
  expect(await opacity(page, '.means.is')).toBe('0')

  // The end of the half screen for which the band stays.
  await scrollTo(page, '.stroke', -0.5)
  await expect.poll(() => moved(page, '.was .tra')).toBe(-575)
  await expect(page.locator('.stem')).not.toBeInViewport()
  expect(await opacity(page, '.means.was')).toBe('0')
  expect(await opacity(page, '.means.is')).toBe('1')
})

const drawn = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate(element => Number.parseFloat(getComputedStyle(element).backgroundSize))

test('the marker and the strike run with the scroll', async ({ page }) => {
  await open(page)
  await yearIn(page, '.decides').selectOption('2029')
  const runs = {
    '.mail .take': '.mail .row:has(.take)',
    '.mail .cannot': '.mail .row:has(.cannot)',
    '.posting .take': '.posting:has(.take)',
    '.posting .cannot': '.posting:has(.cannot)',
    '.posting .missing': '.posting:has(.missing)',
    '.never .cannot': '.never li',
  }
  for (const [run, holder] of Object.entries(runs)) {
    await scrollTo(page, holder, 1)
    await expect.poll(() => drawn(page, run), run).toBe(0)
    await scrollTo(page, holder, 0.1)
    await expect.poll(() => drawn(page, run), run).toBe(100)
  }
})

for (const width of [320, 375]) {
  test(`the start page has no sideways scroll at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 667 })
    await open(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  })
}

test('the sentence with the year stays on screen while the three postings pass', async ({
  page,
}) => {
  await open(page)
  for (const company of ['Quillbase', 'Tidemark', 'Norrsken Labs']) {
    await card(page, company).locator('.answer').scrollIntoViewIfNeeded()
    await expect(yearIn(page, '.decides'), company).toBeInViewport()
  }
  // On a phone only the sentence stays: the heading would cover half of each posting.
  if (test.info().project.name === 'phone') {
    await expect(page.locator('#decides')).not.toBeInViewport()
  }
})

test('the word hangs from a bar as thick as its own', async ({ page }) => {
  await open(page)
  const word = await page.locator('.top .logo svg').boundingBox()
  const bar = await page
    .locator('.top')
    .evaluate(top => Number.parseFloat(getComputedStyle(top, '::before').height))
  // The bar of the word is 254 of the 3218 units of its width.
  expect(bar).toBeCloseTo(((word?.width ?? 0) * 254) / 3218, 0)
})

test('the menu stands next to the large word, not on it', async ({ page }) => {
  for (const width of [768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page)
    const word = await page.locator('.top .logo svg').boundingBox()
    const first = await page.getByRole('link', { name: 'Find', exact: true }).boundingBox()
    const last = await page.getByRole('link', { name: 'Guide', exact: true }).boundingBox()
    expect(first?.x).toBeGreaterThan((word?.x ?? 0) + (word?.width ?? 0))
    expect((last?.x ?? width) + (last?.width ?? 0)).toBeLessThan(width)
    expect(word?.width).toBeGreaterThan(width * 0.35)
  }
})

for (const motion of ['reduce', 'no-preference'] as const) {
  test(`the start page passes axe, motion ${motion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion })
    await open(page)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations).toEqual([])
  })
}

test('the start page loads less than 60 KB of script', async ({ page }) => {
  const scripts: Promise<Buffer>[] = []
  page.on('response', answer => {
    if (answer.request().resourceType() === 'script') scripts.push(answer.body())
  })
  await open(page)
  await page.waitForLoadState('networkidle')
  // The island runtime of Astro stands in the HTML itself.
  const inline = await page.locator('script:not([src]):not([type])').allTextContents()
  const bodies = [...(await Promise.all(scripts)), ...inline]
  const bytes = bodies.reduce((sum, body) => sum + gzipSync(body).length, 0)
  test.info().annotations.push({ type: 'script bytes, compressed', description: String(bytes) })
  expect(scripts.length).toBeGreaterThan(0)
  expect(bytes).toBeLessThan(60_000)
})

test('each page says what it is to a search engine and to a chat', async ({ page, request }) => {
  await page.goto('/')
  const meta = (name: string) =>
    page.locator(`meta[property="${name}"], meta[name="${name}"]`).getAttribute('content')
  expect(await meta('og:title')).toBe(await page.title())
  expect(await meta('twitter:card')).toBe('summary_large_image')
  expect(await meta('og:image')).toBe('https://getpatra.vercel.app/og.png')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://getpatra.vercel.app/',
  )
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
  const about = await page.locator('script[type="application/ld+json"]').textContent()
  expect(JSON.parse(about ?? '')).toMatchObject({
    '@type': 'WebApplication',
    url: 'https://getpatra.vercel.app/',
  })

  await page.goto('/write')
  expect(await meta('og:title')).toBe(await page.title())
  expect(await meta('og:url')).toBe('https://getpatra.vercel.app/write')

  for (const path of ['/track', '/you']) {
    await page.goto(path)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  }

  const map = await (await request.get('/sitemap.xml')).text()
  expect(map).toContain('<loc>https://getpatra.vercel.app/</loc>')
  expect(map).toContain('<loc>https://getpatra.vercel.app/guide/traps</loc>')
  expect(map).not.toMatch(/track|\/you|connect|404|\/api\//)
  const robots = await (await request.get('/robots.txt')).text()
  expect(robots).toContain('Disallow: /api/\nDisallow: /connect\n')
  expect(robots).toContain('Sitemap: https://getpatra.vercel.app/sitemap.xml')
  for (const [path, type] of [
    ['/og.png', 'image/png'],
    ['/apple-touch-icon.png', 'image/png'],
  ] as const) {
    const answer = await request.get(path)
    expect(answer.headers()['content-type']).toBe(type)
  }
})
