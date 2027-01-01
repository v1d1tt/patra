import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

/** The public sites answer with invented data. Another request to them stops the test. */
async function inventSites(page: Page, github: 'answers' | 'is silent' = 'answers') {
  const now = new Date().toISOString()
  const asked: string[] = []
  await page.route(/^https:\/\/(hn\.algolia\.com|api\.github\.com)\//, route => {
    const url = new URL(route.request().url())
    asked.push(url.href)
    const answer = (json: unknown) => route.fulfill({ json })
    if (url.host === 'api.github.com') {
      if (github === 'is silent') return route.fulfill({ status: 403, json: {} })
      if (url.pathname === '/search/users') return answer({ items: [{ login: 'quillbase' }] })
      if (url.pathname === '/orgs/quillbase/repos') {
        return answer([{ name: 'quill-js', stargazers_count: 9 }])
      }
      if (url.pathname === '/repos/quillbase/quill-js/releases') {
        const html_url = 'https://github.com/quillbase/quill-js/releases/4'
        return answer([{ name: 'v4.0 with offline notes', html_url, published_at: now }])
      }
      if (url.pathname === '/search/issues') return answer({ items: [] })
    }
    if (url.pathname.endsWith('/search_by_date')) {
      if (url.searchParams.get('tags') === 'story,author_whoishiring') {
        return answer({ hits: [{ title: 'Ask HN: Who is hiring? (May 2031)', objectID: '77' }] })
      }
      return answer({ hits: [{ title: 'Show HN: Quillbase', created_at: now, objectID: '5' }] })
    }
    if (url.pathname.endsWith('/search')) {
      const post = (objectID: string, comment_text: string) => ({
        objectID,
        comment_text,
        parent_id: 77,
      })
      return answer({
        hits: [
          post('1', 'Inkwell | Engineers | REMOTE worldwide<p>We make pens.'),
          post('2', 'Nibs | Engineers | On site, Oslo'),
        ],
      })
    }
    return route.abort()
  })
  return asked
}

async function start(page: Page, company = 'Quillbase') {
  await page.goto('/write')
  await page.getByLabel('Company', { exact: true }).fill(company)
  await page.getByRole('button', { name: 'Write to them' }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`at ${company}`)
}

async function giveHook(page: Page) {
  await page
    .getByLabel(/Say it in one sentence/)
    .fill("a search for 'rate limit' in the Quillbase docs shows the 2024 page first")
  await page.getByLabel('The link that shows it').fill('https://example.dev/qb')
  await page.getByRole('button', { name: 'Use this Hook' }).click()
}

const letter = `Hi Maya,

A search for 'rate limit' in the Quillbase docs shows the 2024 page first. The steps are at https://example.dev/qb

I would rank a docs page by its release date, so the 2024 page drops below the new one. I did it in a docs search of my own.

I am free full time from May to July. Would you take an intern for this?

Asha`

test('a student finds a hook, writes, sees what is generic, and sends', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await start(page)
  await giveHook(page)

  // The first text starts with the Hook and has gaps, so it cannot go out yet.
  const text = page.getByLabel('Text of the Email')
  await expect(text).toHaveValue(/^Hi \[first name\],\n\nA search for 'rate limit'/)
  await expect(page.getByRole('heading', { name: 'Fix before you send' })).toBeVisible()
  await page.getByLabel('First name of the person').fill('Maya Lind')
  await page.getByLabel('First name of the person').blur()
  await expect(text).toHaveValue(/^Hi Maya,/)

  await text.fill('Dear Hiring Manager,\n\nI am a student. I love Quillbase.\n\nAsha')
  await expect(page.locator('.marks .anyone')).toHaveCount(2)
  await expect(page.getByText(/0 of 2 sentences are true for Quillbase only/)).toBeVisible()
  await expect(page.getByText('Start with them, not with you.')).toBeVisible()

  await page.getByLabel('Subject').fill('Old page first in Quillbase search')
  await text.fill(letter)
  await expect(
    page.getByRole('heading', { name: 'Only Quillbase can get this letter' }),
  ).toBeVisible()
  await expect(page.locator('.marks .theirs').first()).toContainText('A search for')

  await page.getByRole('button', { name: /Read it with the name of/ }).click()
  await expect(page.locator('.swap')).toContainText("'rate limit' in the Cardboard docs")
  await page.getByRole('button', { name: 'Back to Quillbase' }).click()

  await page.getByRole('button', { name: 'Copy the text' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(letter)
  // A changed text is not the copied one.
  await text.fill(`${letter}\n\nP.S. One more line.`)
  await expect(page.getByRole('button', { name: 'Copied' })).toHaveCount(0)
  await text.fill(letter)
  const mail = await page
    .getByRole('link', { name: 'Open it in your mail app' })
    .getAttribute('href')
  expect(mail).toMatch(/^mailto:\?subject=Old%20page%20first/)

  await page.getByRole('button', { name: 'I sent it' }).click()
  await expect(page.getByRole('heading', { name: /^Sent on/ })).toBeVisible()
  // A wrong press goes back in the list too.
  const states = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem('patra.vault') ?? '').applications.map(
        ({ state }: { state: string }) => state,
      ),
    )
  expect(await states()).toEqual(['applied'])
  await page.getByRole('button', { name: 'I did not send it' }).click()
  expect(await states()).toEqual(['saved'])
  await page.getByRole('button', { name: 'I sent it' }).click()
  expect(await states()).toEqual(['applied'])
  await page.goto('/track')
  await expect(page.getByText('Quillbase').first()).toBeVisible()
  await page.goto('/write')
  await expect(page.getByText(/Email\. Sent on/)).toBeVisible()

  // The second letter goes to the same person and needs a new Hook.
  await page
    .getByText(/Email\. Sent on/)
    .locator('..')
    .getByRole('link', { name: 'Open' })
    .click()
  await page.getByRole('button', { name: 'Write again with a new Hook' }).click()
  await expect(page.getByLabel('First name of the person')).toHaveValue('Maya Lind')
  await expect(page.getByLabel(/Say it in one sentence/)).toBeVisible()
  await expect(page.getByRole('heading', { name: /^Sent on/ })).toHaveCount(0)
})

test('the news of a company comes from public sites, and nothing about the student goes there', async ({
  page,
}) => {
  const asked = await inventSites(page)
  await start(page)
  expect(asked).toEqual([])
  await page.getByRole('button', { name: 'Look for news' }).click()
  await expect(page.getByRole('link', { name: 'Show HN: Quillbase' })).toBeVisible()
  const release = page.locator('.found li', { hasText: 'You released quill-js v4.0' })
  await release.getByRole('button', { name: 'Use it' }).click()
  await expect(page.getByLabel('Text of the Email')).toHaveValue(
    /You released quill-js v4.0 with offline notes\./,
  )
  for (const url of asked) expect(decodeURIComponent(url)).not.toMatch(/graduate|202[7-9]-0/)
})

test('a silent site is named, and the other one still helps', async ({ page, errors }) => {
  errors.expect(/403 \(Forbidden\) https:\/\/api\.github\.com/)
  await inventSites(page, 'is silent')
  await start(page)
  await page.getByRole('button', { name: 'Look for news' }).click()
  await expect(page.getByText(/^GitHub did not answer/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Show HN: Quillbase' })).toBeVisible()
})

test('companies that hire on Hacker News and take people from anywhere', async ({ page }) => {
  await inventSites(page)
  await page.goto('/write')
  await page.getByRole('radio', { name: 'Hiring on Hacker News' }).check()
  await expect(
    page.getByText(/^Who is hiring\? \(May 2031\)\. The first line of 1 posts/),
  ).toBeVisible()
  await expect(page.getByText('Nibs')).toHaveCount(0)
  await page.getByRole('button', { name: 'Write to them' }).last().click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('at Inkwell')
})

test('slides become a PowerPoint file', async ({ page }) => {
  await start(page)
  await page.getByLabel('Kind of letter').selectOption('deck')
  await giveHook(page)
  await expect(page.locator('.slides li')).toHaveCount(5)
  await page.getByLabel(/A picture for the first slide/).setInputFiles({
    name: 'bug.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==',
      'base64',
    ),
  })
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Make the PowerPoint file' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('For Quillbase.pptx')
  // A PowerPoint file is a ZIP file.
  expect((await readFile(await file.path())).subarray(0, 2).toString()).toBe('PK')
})

test('the words of the student survive a new kind and a new hook', async ({ page }) => {
  await start(page)
  await giveHook(page)
  const text = (kind: string) => page.getByLabel(`Text of the ${kind}`)
  await page.getByLabel('Kind of letter').selectOption('note')
  // The tool made this text, so it changes with the kind.
  await expect(text('LinkedIn note')).toHaveValue(/^Hi \[first name\], A search for/)
  await text('LinkedIn note').fill('My own words about Quillbase.')
  await page.getByLabel('Kind of letter').selectOption('message')
  await expect(text('LinkedIn message')).toHaveValue('My own words about Quillbase.')
  await page.getByRole('button', { name: 'Change the Hook' }).click()
  await giveHook(page)
  await expect(text('LinkedIn message')).toHaveValue('My own words about Quillbase.')
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Your letters' })).toBeVisible()
})

test('the page has no problem that axe can see, also on a small phone', async ({ page }) => {
  await inventSites(page)
  const check = async () => {
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    expect(wide).toBeLessThanOrEqual(0)
  }
  await page.goto('/write')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await check()
  await start(page)
  await check()
  await giveHook(page)
  await check()
  await page.setViewportSize({ width: 320, height: 640 })
  await check()
})
