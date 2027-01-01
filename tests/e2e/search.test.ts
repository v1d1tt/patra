import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { keysOf, readCode, unlock } from '../../src/lib/vault-code.ts'

/*
  Invented answers of TinyFish in the form of its documentation. No test asks TinyFish: each
  request to one of its hosts is answered here, and the key is invented.
*/
const KEY = 'tf-invented-key-1234'
const KEY_NAME = 'patra.tinyfish-key'

/** Every request of the page. */
const asked: { url: string; method: string; headers: Record<string, string>; body: string }[] = []
const errors: string[] = []
test.beforeEach(({ page }) => {
  asked.length = 0
  errors.length = 0
  page.on('request', request => {
    asked.push({
      url: request.url(),
      method: request.method(),
      headers: request.headers(),
      body: request.postData() ?? '',
    })
  })
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    // The browser logs each answer that is not ok. Some tests ask for such an answer.
    const isRefusal = message.text().startsWith('Failed to load resource')
    if (message.type() === 'error' && !isRefusal) errors.push(message.text())
  })
})
test.afterEach(({ baseURL }) => {
  expect(errors).toEqual([])
  for (const { url, headers, body } of asked) {
    // The key is never in an address, and it goes to TinyFish only.
    expect(url).not.toContain(KEY)
    const ours = url.startsWith(baseURL as string)
    if (ours) expect(JSON.stringify(headers) + body).not.toContain(KEY)
    if (headers['x-api-key']) expect(new URL(url).hostname).toMatch(/\.tinyfish\.ai$/)
  }
})

const toTinyFish = () => asked.filter(({ url }) => /\.tinyfish\.ai\//.test(url))

async function openWithKey(page: Page) {
  await page.goto('/search')
  await page.getByLabel('Your TinyFish key').fill(KEY)
  await page.getByRole('button', { name: 'Save the key' }).click()
  await expect(page.getByText('Your TinyFish key is saved in this browser.')).toBeVisible()
}

const results = [
  {
    position: 1,
    site_name: 'quillbase.dev',
    title: 'Software Intern at Quillbase',
    snippet: 'Join us in Pune. <img src=x onerror=alert(1)>',
    url: 'https://quillbase.dev/jobs/4',
  },
  {
    position: 2,
    site_name: 'linkedin.com',
    title: 'Intern at Inkwell',
    snippet: 'A post.',
    url: 'https://www.linkedin.com/jobs/view/9',
  },
]

async function inventSearch(page: Page) {
  await page.route('https://api.search.tinyfish.ai/**', route =>
    route.fulfill({ json: { query: 'x', results, total_results: 2 } }),
  )
  await page.route('https://api.fetch.tinyfish.ai/**', route =>
    route.fulfill({
      json: {
        results: [
          {
            url: 'https://quillbase.dev/jobs/4',
            title: 'Software Intern at Quillbase',
            text: '<p>Location: Pune, India</p><p>Open to students who graduate in 2030.</p>',
          },
        ],
        errors: [],
      },
    }),
  )
}

test('without a key nothing goes to TinyFish, and the page says how to get one', async ({
  page,
}) => {
  await page.goto('/search')
  await expect(page.getByRole('link', { name: 'agent.tinyfish.ai/api-keys' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Search' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Spend at most/ })).toHaveCount(0)
  await page.getByLabel('Your TinyFish key').fill('not a key')
  await page.getByRole('button', { name: 'Save the key' }).click()
  await expect(page.getByText('This is not a key.')).toBeVisible()
  expect(toTinyFish()).toEqual([])
})

test('a search shows results, reads the chosen pages and leaves a closed site alone', async ({
  page,
}) => {
  await inventSearch(page)
  await openWithKey(page)
  await page.getByLabel('Your words').fill('robotics')
  await expect(page.getByLabel(/The question that goes/)).toHaveValue(/^robotics AI or software/)
  await page.getByLabel(/The question that goes/).fill('robot interns in Pune')
  await page.getByRole('button', { name: 'Search' }).click()

  await expect(page.getByText('2 results.')).toBeVisible()
  await expect(page.locator('.result img')).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: /Read this page/ })).toHaveCount(1)
  await expect(page.getByText('This site does not let a tool read it.')).toBeVisible()
  const [first] = toTinyFish()
  expect(new URL(first?.url as string).searchParams.get('query')).toBe('robot interns in Pune')
  expect(first?.headers['x-api-key']).toBe(KEY)

  await page.getByRole('checkbox', { name: /Read this page/ }).check()
  await page.getByRole('button', { name: 'Read these pages' }).click()
  const found = page.locator('.found')
  await expect(found.locator('.facts')).toContainText('Location: Pune, India')
  await expect(found.locator('.facts')).toContainText('graduate in 2030')
  await expect(found.getByRole('button', { name: 'Track it' })).toBeVisible()
  const sent = toTinyFish()
    .filter(({ url, method }) => url.includes('fetch') && method === 'POST')
    .map(({ body }) => JSON.parse(body))
  expect(sent).toEqual([{ urls: ['https://quillbase.dev/jobs/4'], format: 'html' }])
})

test('a link that the Shared List has is not shown again', async ({ page }) => {
  const opening = {
    id: 'x:1',
    title: 'Software Intern',
    company: 'Quillbase',
    companyUrl: null,
    url: 'https://www.quillbase.dev/jobs/4?utm_source=a',
    source: 'ashby',
    work: ['software'],
    postedOn: null,
    closesOn: null,
    facts: {},
    read: true,
  }
  await page.route('**/api/openings*', route =>
    route.fulfill({ json: { sources: [], openings: [opening] } }),
  )
  await inventSearch(page)
  await openWithKey(page)
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(page.getByText('1 result. 1 more in the list of Patra already')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Software Intern at Quillbase' })).toHaveCount(0)
})

const errorsInWords = [
  [401, 'TinyFish did not accept the key.'],
  [402, 'Your TinyFish account has no credit for this.'],
  [429, 'Too many requests for TinyFish.'],
  [500, 'TinyFish gave no answer.'],
] as const

for (const [status, words] of errorsInWords) {
  test(`an answer ${status} is said in words`, async ({ page }) => {
    await page.route('https://api.search.tinyfish.ai/**', route =>
      route.fulfill({ status, json: { error: { code: 'X', message: 'x' } } }),
    )
    await openWithKey(page)
    await page.getByRole('button', { name: 'Search' }).click()
    await expect(page.getByText(words)).toBeVisible()
  })
}

const stream = (...events: object[]) =>
  events.map(event => `data: ${JSON.stringify(event)}\n\n`).join('')

const opening = {
  title: 'Data Intern',
  company: 'Quillbase',
  link: 'https://quillbase.dev/jobs/7',
  lines: ['Open to students who graduate in 2030. <img src=x onerror=alert(1)>'],
}

const RUN = 'https://agent.tinyfish.ai/v1/runs/run-1'

async function inventRun(page: Page) {
  await page.route('https://agent.tinyfish.ai/v1/automation/run-sse', route =>
    route.fulfill({
      contentType: 'text/event-stream',
      body: stream(
        { type: 'STARTED', run_id: 'run-1', timestamp: 't' },
        { type: 'PROGRESS', run_id: 'run-1', purpose: 'Open the careers page', timestamp: 't' },
        { type: 'HEARTBEAT', timestamp: 't' },
        { type: 'COMPLETE', run_id: 'run-1', status: 'COMPLETED', result: {}, timestamp: 't' },
      ),
    }),
  )
  await page.route(RUN, route =>
    route.fulfill({
      json: {
        run_id: 'run-1',
        status: 'COMPLETED',
        num_of_steps: 4,
        result: { openings: [opening] },
      },
    }),
  )
}

const runs = () => asked.filter(({ url, method }) => url.includes('run-sse') && method === 'POST')

test('the agent starts only on the button that names the price, and then shows the cost', async ({
  page,
}) => {
  await inventRun(page)
  await openWithKey(page)
  await expect(page.getByRole('link', { name: 'agent.tinyfish.ai/beta' })).toBeVisible()
  const site = page.getByLabel('The address of one site')
  await site.fill('https://quillbase.dev/careers')
  // Enter in the field is not a yes to the price.
  await site.press('Enter')
  await expect(page.getByText('At most 15 steps, at $0.016 a step.')).toBeVisible()
  expect(runs()).toEqual([])

  await page.getByRole('button', { name: 'Spend at most $0.24' }).click()
  await expect(page.getByRole('list', { name: 'Steps of the agent' })).toContainText(
    'Open the careers page',
  )
  await expect(page.getByText('The run used 4 steps.')).toContainText('that is $0.064.')
  const found = page.locator('.found')
  await expect(found.locator('.facts')).toContainText('<img src=x onerror=alert(1)>')
  await expect(found.locator('img')).toHaveCount(0)
  await expect(found.getByRole('button', { name: 'Track it' })).toBeVisible()

  expect(runs()).toHaveLength(1)
  const sent = JSON.parse(runs()[0]?.body ?? '{}')
  expect(sent.url).toBe('https://quillbase.dev/careers')
  expect(sent.agent_config).toEqual({ max_steps: 14 })
  expect(sent.goal).toContain('Do not sign in.')
  expect(runs()[0]?.headers['x-api-key']).toBe(KEY)
})

test('the agent does not go to a site that forbids it', async ({ page }) => {
  await openWithKey(page)
  await page.getByLabel('The address of one site').fill('https://internshala.com/internships')
  await page.getByRole('button', { name: 'Spend at most $0.24' }).click()
  await expect(page.getByText('This site does not let a tool read it.')).toBeVisible()
  expect(toTinyFish()).toEqual([])
})

test('an account without the step limit gets no run, and the page says so', async ({ page }) => {
  await page.route('https://agent.tinyfish.ai/v1/automation/run-sse', route =>
    route.fulfill({ status: 403, json: { error: { code: 'FORBIDDEN', message: 'beta' } } }),
  )
  await openWithKey(page)
  await page.getByLabel('The address of one site').fill('https://quillbase.dev/careers')
  await page.getByRole('button', { name: 'Spend at most $0.24' }).click()
  await expect(page.getByText('TinyFish did not start the run, and it cost nothing.')).toBeVisible()
  expect(toTinyFish().filter(({ method }) => method === 'POST')).toHaveLength(1)
})

test('Stop ends the run at TinyFish too', async ({ page }) => {
  // A stream that stays open: the page gets its first event and then waits.
  await page.addInitScript(() => {
    const real = window.fetch
    window.fetch = async (input, init) => {
      const answer = await real(input, init)
      if (!String(input).endsWith('/run-sse')) return answer
      const first = new TextEncoder().encode(await answer.text())
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(first)
          init?.signal?.addEventListener('abort', () => controller.error(init.signal?.reason))
        },
      })
      return new Response(body, { headers: answer.headers })
    }
  })
  await page.route('https://agent.tinyfish.ai/v1/automation/run-sse', route =>
    route.fulfill({
      contentType: 'text/event-stream',
      body: stream(
        { type: 'STARTED', run_id: 'run-1', timestamp: 't' },
        { type: 'PROGRESS', run_id: 'run-1', purpose: 'Open the careers page', timestamp: 't' },
      ),
    }),
  )
  // The first stop does not arrive. The page must say so, and must not act as if it did.
  let stops = 0
  await page.route(`${RUN}/cancel`, route =>
    stops++ === 0
      ? route.fulfill({ status: 500, json: {} })
      : route.fulfill({
          json: { run_id: 'run-1', status: 'CANCELLED', cancelled_at: 't', message: null },
        }),
  )
  await page.route(RUN, route =>
    route.fulfill({ json: { run_id: 'run-1', status: 'CANCELLED', num_of_steps: 2 } }),
  )
  await openWithKey(page)
  await page.getByLabel('The address of one site').fill('https://quillbase.dev/careers')
  await page.getByRole('button', { name: 'Spend at most $0.24' }).click()
  await expect(page.getByText('Open the careers page')).toBeVisible()
  await expect(page.getByRole('button', { name: /Spend at most/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByText('TinyFish did not take the stop.')).toBeVisible()
  await page.getByRole('button', { name: 'Stop' }).click()

  await expect(page.getByText('You stopped the run.')).toContainText('that is $0.032.')
  const cancels = asked.filter(({ url, method }) => url.endsWith('/cancel') && method === 'POST')
  expect(cancels.map(({ url }) => url)).toEqual([`${RUN}/cancel`, `${RUN}/cancel`])
  expect(cancels[0]?.headers['x-api-key']).toBe(KEY)
})

test('the key is in no Locked Copy and in no file, and Delete all removes it', async ({ page }) => {
  await openWithKey(page)
  await page.goto('/you')
  const put = page.waitForRequest(
    request => request.method() === 'PUT' && request.url().includes('/api/vault'),
  )
  await page.getByRole('button', { name: 'Make a Vault Code' }).click()
  const locked = (await put).postDataBuffer() as Buffer
  await expect(page.getByText(/^Saved on the server at/)).toBeVisible()
  // Open the Locked Copy as the Student would, and read all that is in it.
  const code = readCode(await page.locator('.code code').innerText())
  const opened = await unlock(
    new Uint8Array(locked),
    await keysOf(code as NonNullable<typeof code>),
  )
  expect(opened).toContain('"profile"')
  expect(opened).not.toContain(KEY)

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Take out your data' }).click()
  const file = await readFile(await (await download).path(), 'utf8')
  expect(file).toContain('"profile"')
  expect(file).not.toContain(KEY)
  expect(await page.evaluate(name => localStorage.getItem(name), KEY_NAME)).toBe(KEY)

  await page.getByRole('button', { name: 'Delete all' }).click()
  await page.getByRole('button', { name: 'Yes, delete all' }).click()
  await expect(page.getByText('All your data is deleted.')).toBeVisible()
  expect(await page.evaluate(name => localStorage.getItem(name), KEY_NAME)).toBeNull()
})

test('the key goes when the Student says so, also in another tab', async ({ page, context }) => {
  await openWithKey(page)
  const other = await context.newPage()
  await other.goto('/search')
  await expect(other.getByText('Your TinyFish key is saved in this browser.')).toBeVisible()
  await page.getByRole('button', { name: 'Forget the key' }).click()
  await expect(page.getByText('Patra removed the key from this browser.')).toBeVisible()
  expect(await page.evaluate(name => localStorage.getItem(name), KEY_NAME)).toBeNull()
  await expect(other.getByLabel('Your TinyFish key')).toBeVisible()
})

test('the page works with the keyboard, at 375 px, and passes axe', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await inventSearch(page)
  await page.goto('/search')
  await page.getByLabel('Your TinyFish key').fill(KEY)
  await page.keyboard.press('Enter')
  await page.getByLabel('Your words').fill('react')
  await page.keyboard.press('Enter')
  await page.getByRole('checkbox', { name: /Read this page/ }).focus()
  await page.keyboard.press('Space')
  await page.getByRole('button', { name: 'Read these pages' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.found')).toBeVisible()

  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
  const wider = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  expect(wider).toBe(false)
})
