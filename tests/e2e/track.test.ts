import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { addDays, dayOf, type Step } from '../../src/lib/next-step.ts'
import type { Application, State, Vault } from '../../src/lib/vault.ts'
import { expect, test } from './fixtures.ts'

const today = dayOf(new Date())
const inDays = (days: number) => addDays(today, days)

const application = (
  name: string,
  state: State,
  next: Step | null,
  more: Partial<Application> = {},
): Application => ({
  id: `https://example.com/jobs/${name.toLowerCase()}`,
  kind: 'internship',
  title: `${name} Intern`,
  company: 'Example Labs',
  url: `https://example.com/jobs/${name.toLowerCase()}`,
  from: null,
  state,
  closesOn: null,
  next,
  followUps: 0,
  notes: '',
  changedAt: 1,
  ...more,
})

const six = [
  application(
    'Alpha',
    'saved',
    { on: inDays(3), what: 'Apply', kind: 'apply' },
    { closesOn: inDays(5) },
  ),
  application('Bravo', 'applied', { on: inDays(-2), what: 'Write again', kind: 'write' }),
  application('Charlie', 'applied', { on: inDays(20), what: 'Write again', kind: 'write' }),
  application('Delta', 'talking', { on: today, what: 'Send the task', own: true }),
  application('Echo', 'offer', null, { notes: 'They pay each month.' }),
  application('Foxtrot', 'closed', { on: today, what: 'Write again', kind: 'write' }),
]

async function start(page: Page, applications = six) {
  await page.addInitScript(
    text => {
      if (localStorage.getItem('seeded')) return
      localStorage.setItem('seeded', 'yes')
      localStorage.setItem('patra.vault', text)
    },
    JSON.stringify({ applications } satisfies Partial<Vault>),
  )
  await page.goto('/track')
}

const group = (page: Page, name: string) =>
  page.locator('section', { has: page.getByRole('heading', { level: 2, name, exact: true }) })
const due = (page: Page) => page.locator('.due > li')
const done = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^Done: .*, ${name} Intern,`) })
const stateOf = (page: Page, name: string) =>
  page.getByLabel(`State of ${name} Intern, Example Labs`)
const said = (page: Page) => page.locator('.said')

/** With the narrowest phone that the pages must fit. */
async function noErrorAndNoSideScroll(page: Page) {
  await page.setViewportSize({ width: 375, height: 800 })
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
  const wider = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  )
  expect(wider).toBe(false)
}

test('what is due comes first, in date order, with one yellow mark', async ({ page }) => {
  await start(page)
  await expect(due(page)).toHaveCount(3)
  await expect(due(page).nth(0)).toContainText('Bravo Intern')
  await expect(due(page).nth(0)).toContainText('Late since')
  await expect(due(page).nth(1)).toContainText('Delta Intern')
  await expect(due(page).nth(2)).toContainText('Alpha Intern')
  await expect(page.locator('.take')).toHaveCount(1)
  await expect(page.locator('.take')).toHaveText('Write again')
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'This week',
    'To do',
    'Sent',
    'Talking',
    'Offer',
  ])
  // Closed is folded.
  await expect(page.getByRole('heading', { name: 'Foxtrot Intern' })).toBeHidden()
  await page.getByText('Closed (1)').click()
  await expect(page.getByRole('heading', { name: 'Foxtrot Intern' })).toBeVisible()
  await noErrorAndNoSideScroll(page)
})

test('done, a new state and a new step each show a result in words', async ({ page }) => {
  await start(page)
  await done(page, 'Bravo').click()
  await expect(said(page)).toHaveText(/^Done\. Next step on \d+ \w+: Write once more\.$/)
  await expect(page.locator('#due')).toBeFocused()

  await done(page, 'Alpha').click()
  await expect(said(page)).toContainText("Done. Alpha Intern is now 'Sent'.")
  await expect(group(page, 'Sent')).toContainText('Alpha Intern')

  // Own words stay when the state changes.
  await stateOf(page, 'Delta').selectOption('Offer')
  await expect(said(page)).toContainText("Delta Intern is now 'Offer'.")
  await expect(stateOf(page, 'Delta')).toBeFocused()
  await expect(group(page, 'Offer')).toContainText('Send the task')

  await page.getByRole('button', { name: 'Add a step for Echo Intern, Example Labs' }).click()
  await page.getByLabel('What to do.').fill('Answer the offer')
  await page.getByLabel('On which day').fill(inDays(1))
  await page.getByRole('button', { name: 'Save the step' }).click()
  await expect(said(page)).toContainText('The step is saved.')
  await expect(due(page).filter({ hasText: 'Answer the offer' })).toHaveCount(1)
  await expect(
    page.getByRole('button', { name: 'Change the step for Echo Intern, Example Labs' }),
  ).toBeFocused()

  await stateOf(page, 'Echo').selectOption('Closed')
  await expect(page.locator('#closed')).toBeFocused()
  await expect(due(page).filter({ hasText: 'Echo Intern' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Add a note for Charlie Intern, Example Labs' }).click()
  await page.getByLabel('Notes for Charlie Intern, Example Labs').fill('Ask for Asha.')
  await page.reload()
  await expect(page.getByLabel('Notes for Charlie Intern, Example Labs')).toHaveValue(
    'Ask for Asha.',
  )
  await expect(stateOf(page, 'Delta')).toHaveValue('offer')
})

test('remove leaves an undo in its place, and undo brings all back', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Remove Echo Intern, Example Labs' }).click()
  const undo = page.getByRole('button', { name: 'Undo: remove Echo Intern, Example Labs' })
  await expect(undo).toBeFocused()
  await expect(group(page, 'Offer')).toContainText('You removed Echo Intern, Example Labs.')
  await expect(said(page)).toHaveText('Echo Intern is removed.')
  await undo.click()
  await expect(said(page)).toHaveText('Echo Intern is back.')
  await expect(page.getByLabel('Notes for Echo Intern, Example Labs')).toHaveValue(
    'They pay each month.',
  )
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Echo Intern' })).toBeVisible()

  await page.getByRole('button', { name: 'Remove Echo Intern, Example Labs' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Echo Intern' })).toHaveCount(0)
})

test('all dates go in one calendar file, and each step has a Google Calendar link', async ({
  page,
}) => {
  await start(page)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Put all dates in a calendar file' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('patra.ics')
  const ics = await readFile(await file.path(), 'utf8')
  // The closing date of Alpha, and the steps of Alpha, Bravo, Charlie and Delta.
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(5)
  expect(ics).toContain(`DTSTART;VALUE=DATE:${inDays(5).replaceAll('-', '')}`)
  expect(ics).not.toContain('Foxtrot')
  await expect(said(page)).toContainText('Saved patra.ics with 5 dates.')

  const link = due(page)
    .first()
    .getByRole('link', { name: /^Add to Google Calendar/ })
  const address = new URL((await link.getAttribute('href')) ?? '')
  expect(address.hostname).toBe('calendar.google.com')
  expect(address.searchParams.get('text')).toBe('Write again: Bravo Intern, Example Labs')
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
})

test('an opening that is tracked in Find gets the step to apply 2 days before it closes', async ({
  page,
}) => {
  await page.goto('/find')
  await expect(page.getByText(/openings from \d+ sources/)).toBeVisible()
  const look = page.getByRole('button', { name: 'Look for new openings' })
  if (await look.isVisible()) await look.click()
  await expect(page.getByText(/You can look again at/)).toBeVisible()
  const first = page.locator('.opening').first()
  await first.getByRole('button', { name: 'Track it' }).click()
  await first.getByRole('link', { name: 'In your list' }).click()
  const [one] = await page.evaluate(
    () => (JSON.parse(localStorage.getItem('patra.vault') ?? '{}') as Vault).applications,
  )
  expect(one?.id).toBe(one?.url)
  expect(one?.next).toEqual({
    on: addDays(one?.closesOn ?? today, -2),
    what: 'Apply',
    kind: 'apply',
  })
  await expect(page.getByText('Next: Apply.')).toBeVisible()
})

test('the You page keeps the profile and the proofs', async ({ page }) => {
  await page.goto('/you')
  await page.getByLabel('The degree that you study for').selectOption('master')
  await page.getByLabel('Year you graduate').selectOption({ index: 2 })
  await page.getByLabel('The country where you live').fill('Nepal')
  await page.getByLabel('The country where you live').blur()
  await page.getByRole('checkbox', { name: 'data' }).uncheck()
  await expect(page.getByText('Saved in this browser.')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('The degree that you study for')).toHaveValue('master')
  await expect(page.getByLabel('The country where you live')).toHaveValue('Nepal')
  await expect(page.getByRole('checkbox', { name: 'data' })).not.toBeChecked()

  // A country cannot be empty.
  await page.getByLabel('The country where you live').fill(' ')
  await page.getByLabel('The country where you live').blur()
  await expect(page.getByLabel('The country where you live')).toHaveValue('Nepal')

  const add = async (what: string, link: string) => {
    await page.getByLabel('What you made').fill(what)
    await page.getByLabel('Link').fill(link)
    await page.getByRole('button', { name: 'Add the proof' }).click()
  }
  await add('Bad', 'javascript:alert(1)')
  await expect(page.getByText("The link must start with 'http://' or 'https://'.")).toBeVisible()
  await expect(page.locator('.proofs li')).toHaveCount(0)
  for (let n = 1; n <= 10; n++) await add(`Tool ${n}`, `https://example.com/tool-${n}`)
  await expect(page.locator('.proofs li')).toHaveCount(10)
  await expect(page.getByText('You have 10 proofs.')).toBeVisible()
  await page.getByRole('button', { name: 'Remove the proof Tool 3' }).click()
  await expect(page.locator('.proofs li')).toHaveCount(9)
  await expect(page.getByRole('link', { name: 'Tool 3', exact: true })).toHaveCount(0)
  await noErrorAndNoSideScroll(page)
})

test('the data goes out as a file and comes back, and a broken file changes nothing', async ({
  page,
}, info) => {
  await start(page)
  await page.goto('/you')
  await page.getByLabel(/^In your own words/).fill('I make small tools.')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Take out your data' }).click()
  const file = info.outputPath('patra-data.json')
  await (await download).saveAs(file)
  const text = await readFile(file, 'utf8')
  expect((JSON.parse(text) as Vault).applications).toHaveLength(6)
  expect(text).not.toContain('patra.copy')

  await page.getByRole('button', { name: 'Delete all' }).click()
  await page.getByRole('button', { name: 'Keep my data' }).click()
  await page.getByRole('button', { name: 'Delete all' }).click()
  await page.getByRole('button', { name: 'Yes, delete all' }).click()
  await expect(page.getByText('All your data is deleted.')).toBeVisible()
  await expect(page.getByLabel(/^In your own words/)).toHaveValue('')

  const bring = page.getByLabel('Bring a file back.')
  const give = (content: string) =>
    bring.setInputFiles({
      name: 'data.json',
      mimeType: 'application/json',
      buffer: Buffer.from(content),
    })
  const held = () => page.evaluate(() => localStorage.getItem('patra.vault'))
  const broken = [
    'not json',
    '{}',
    text.slice(0, -10),
    text.replace('"url": "https://example.com/jobs/alpha"', '"url": "javascript:alert(1)"'),
    `${text}${' '.repeat(5_000_000)}`,
  ]
  for (const content of broken) {
    // A new page, so that the message of the file before is gone.
    await page.reload()
    await give(content)
    await expect(page.getByText('This file is broken or is not from Patra.')).toBeVisible()
    expect(await held()).toBeNull()
  }
  await give(text)
  await expect(page.getByText('The file is added to your data.')).toBeVisible()
  await expect(page.getByLabel(/^In your own words/)).toHaveValue('I make small tools.')
  await page.goto('/track')
  await expect(page.getByRole('heading', { name: 'Echo Intern' })).toBeVisible()

  // What was removed after the file was made stays removed.
  await page.getByRole('button', { name: 'Remove Echo Intern, Example Labs' }).click()
  await page.goto('/you')
  await give(text)
  await expect(page.getByText('The file is added to your data.')).toBeVisible()
  await page.goto('/track')
  await expect(page.getByRole('heading', { name: 'Alpha Intern' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Echo Intern' })).toHaveCount(0)
})

test('the You page with a copy has no accessibility or script error', async ({ page, errors }) => {
  errors.expect(/404 \(Not Found\) \S+\/api\/vault/)
  await page.goto('/you')
  await page.getByRole('button', { name: 'Make a Vault Code' }).click()
  await expect(page.getByText(/^Saved on the server at/)).toBeVisible()
  await noErrorAndNoSideScroll(page)
  await page.getByRole('button', { name: 'Delete all' }).click()
  await noErrorAndNoSideScroll(page)
})

test('a Letter that is sent from Write shows in Track as sent, with the day to write again', async ({
  page,
}) => {
  await page.goto('/write')
  await page.locator('form.other').getByLabel('Company').fill('Example Forge')
  await page.locator('form.other').getByRole('button', { name: 'Write to them' }).click()
  await page.getByLabel(/Say it in one sentence/).fill('your docs show the page of 2024 first')
  await page.getByLabel('The link that shows it').fill('https://example.dev/old-page')
  await page.getByRole('button', { name: 'Use this Hook' }).click()
  await page.getByRole('button', { name: 'I sent it' }).click()
  await expect(page.getByRole('heading', { name: /^Sent on/ })).toBeVisible()
  const kept = await page.evaluate(
    () => JSON.parse(localStorage.getItem('patra.vault') ?? '{}') as Vault,
  )
  const today = dayOf(new Date())
  expect(kept.letters[0]?.sentOn).toBe(today)
  expect(kept.applications[0]?.next).toEqual({
    on: addDays(today, 6),
    what: 'Write again',
    kind: 'write',
  })
})

test('an empty note is one press away, and the state has its word', async ({ page }) => {
  await start(page)
  const note = page.getByLabel('Notes for Alpha Intern, Example Labs')
  await expect(note).toHaveCount(0)
  // A note with text shows its field.
  await expect(page.getByLabel('Notes for Echo Intern, Example Labs')).toHaveValue(
    'They pay each month.',
  )
  await page.getByRole('button', { name: 'Add a note for Alpha Intern, Example Labs' }).click()
  await expect(note).toBeFocused()
  await note.fill('Ask Priya.')
  await note.fill('')
  await expect(note).toBeVisible()
  await expect(group(page, 'To do')).toContainText('State')
  await noErrorAndNoSideScroll(page)
})

test('a browser without room says that the change is not saved', async ({ page }) => {
  await page.goto('/you')
  await page.evaluate(() => {
    for (let size = 1e6; size >= 1; ) {
      try {
        localStorage.setItem(`fill${localStorage.length}`, 'x'.repeat(size))
      } catch {
        size = Math.floor(size / 2)
      }
    }
  })
  const about = page.getByLabel(/^In your own words/)
  await about.fill('I like compilers')
  await about.blur()
  await expect(page.getByRole('alert')).toContainText('the last change is not saved')
  await expect(page.getByText('Saved in this browser.')).toHaveCount(0)
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage))
      if (key.startsWith('fill')) localStorage.removeItem(key)
  })
  await about.fill('I like compilers and parsers')
  await expect(page.getByRole('alert')).toHaveCount(0)
})
