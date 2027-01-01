import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { PGlite } from '@electric-sql/pglite'
import type { Browser, BrowserContext, Page } from '@playwright/test'
import type { Application, Vault } from '../../src/lib/vault.ts'
import { keysOf, readCode, unlock } from '../../src/lib/vault-code.ts'
import { expect, test } from './fixtures.ts'

// What the browser logs for an answer of the route that a test asks for.
const NO_COPY_YET = /404 \(Not Found\) \S+\/api\/vault/

/** Invented words. Nothing of this may leave the browser in a form that can be read. */
const WORDS = [
  'Zebrafinch',
  'Quillwort',
  'Marzipan',
  'Obsidian',
  'Pangolin',
  'Kestrel',
  'Tamarind',
  'Juniper',
]

const application: Application = {
  id: 'https://example.com/jobs/tamarind',
  kind: 'internship',
  title: 'Zebrafinch Intern',
  company: 'Quillwort Labs',
  url: 'https://example.com/jobs/tamarind',
  from: null,
  state: 'saved',
  closesOn: '2030-03-10',
  next: { on: '2030-03-08', what: 'Call Obsidian', own: true },
  followUps: 0,
  notes: '',
  changedAt: 1,
}

/** A browser that already holds one Application. */
async function used(browser: Browser, baseURL?: string) {
  const context = await browser.newContext(baseURL ? { baseURL } : {})
  await context.addInitScript(
    text => {
      // The empty page before the first one has no storage.
      if (location.protocol !== 'http:') return
      // Only at the first page, so that a delete stays a delete.
      if (localStorage.getItem('seeded')) return
      localStorage.setItem('seeded', 'yes')
      localStorage.setItem('patra.vault', text)
    },
    JSON.stringify({ applications: [application] } satisfies Partial<Vault>),
  )
  return context
}

const saved = (page: Page) => expect(page.getByText(/^Saved on the server at/)).toBeVisible()

async function makeCode(page: Page) {
  await page.goto('/you')
  await page.getByRole('button', { name: 'Make a Vault Code' }).click()
  await saved(page)
  return page.locator('.code code').innerText()
}

async function useCode(page: Page, typed: string) {
  await page.goto('/you')
  await page.getByLabel('Or write the Vault Code from your other device').fill(typed)
  await page.getByRole('button', { name: 'Use this code' }).click()
}

const notes = (page: Page) => page.getByLabel('Notes for Zebrafinch Intern, Quillwort Labs')
async function addNote(page: Page, text: string) {
  await page
    .getByRole('button', { name: 'Add a note for Zebrafinch Intern, Quillwort Labs' })
    .click()
  await notes(page).fill(text)
}
const about = (page: Page) => page.getByLabel(/^In your own words/)
const put = (page: Page) =>
  page.waitForResponse(
    response => response.request().method() === 'PUT' && response.status() === 204,
  )
const held = (page: Page) =>
  page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('patra.')))

/** All that a browser sends: address, headers and body of each request, as one text. */
function record(context: BrowserContext) {
  const sent: Promise<{
    method: string
    url: string
    headers: Record<string, string>
    bodyBytes: number
    all: string
  }>[] = []
  context.on('request', request => {
    sent.push(
      request.allHeaders().then(headers => ({
        method: request.method(),
        url: request.url(),
        headers,
        bodyBytes: request.postDataBuffer()?.length ?? 0,
        all: [
          request.url(),
          JSON.stringify(headers),
          request.postDataBuffer()?.toString('utf8') ?? '',
        ].join('\n'),
      })),
    )
  })
  return () => Promise.all(sent)
}

/** The forms in which a code could slip out. */
function formsOf(code: string) {
  const bytes = Buffer.from(readCode(code) ?? [])
  expect(bytes).toHaveLength(16)
  return [
    code,
    code.replaceAll('-', ''),
    bytes.toString('hex'),
    bytes.toString('base64').replaceAll('=', ''),
    bytes.toString('base64url'),
  ]
}

function expectNone(text: string, secrets: string[]) {
  const low = text.toLowerCase()
  for (const secret of secrets) expect(low).not.toContain(secret.toLowerCase())
}

test('two devices keep one search, and nothing that can be read leaves them', async ({
  browser,
  errors,
}) => {
  errors.expect(NO_COPY_YET)
  const first = await used(browser)
  const second = await browser.newContext()
  const [sentByFirst, sentBySecond] = [record(first), record(second)]
  const a = await first.newPage()
  const b = await second.newPage()

  const code = await makeCode(a)
  expect(code).toMatch(/^([0-9A-Z]{5}-){4}[0-9A-Z]{6}$/)
  await expect(a.getByText('The server has a copy that only your Vault Code opens.')).toBeVisible()

  // Typed as a person types: small letters and spaces.
  await useCode(b, ` ${code.toLowerCase().replaceAll('-', ' ')} `)
  await expect(b.getByText('This device now has the copy.')).toBeVisible()
  await b.goto('/track')
  await expect(b.getByRole('heading', { name: 'Zebrafinch Intern' })).toBeVisible()

  // Both change different things at the same time.
  await a.goto('/track')
  await b.goto('/you')
  await saved(b)
  await addNote(a, 'Marzipan')
  await b.getByLabel('What you made').fill('Kestrel parser')
  await b.getByLabel('Link').fill('https://example.com/tamarind-parser')
  await b.getByRole('button', { name: 'Add the proof' }).click()
  await about(b).fill('I like Pangolin work.')

  for (const page of [a, b, a]) {
    await page.waitForTimeout(3000)
    await page.goto('/you')
    await saved(page)
  }
  for (const page of [a, b]) {
    await expect(page.getByRole('link', { name: 'Kestrel parser' })).toBeVisible()
    await expect(about(page)).toHaveValue('I like Pangolin work.')
    await page.goto('/track')
    await expect(notes(page)).toHaveValue('Marzipan')
  }

  // Delete all on the first one. The second one learns it and keeps its data.
  await a.goto('/you')
  await saved(a)
  await a.getByRole('button', { name: 'Delete all' }).click()
  await expect(a.getByRole('button', { name: 'Keep my data' })).toBeFocused()
  await a.getByRole('button', { name: 'Yes, delete all' }).click()
  await expect(a.getByText('All your data is deleted.')).toBeVisible()
  await expect(a.getByText('Only here. There is no copy on the server.')).toBeVisible()
  expect(await held(a)).toEqual([])

  await b.goto('/you')
  await expect(b.getByText('The copy is gone from the server.')).toBeVisible()
  const before = (await sentBySecond()).length
  await about(b).fill('I like Juniper work.')
  await b.waitForTimeout(3000)
  // A change after 'gone' does not make the deleted copy again.
  const after = (await sentBySecond()).slice(before)
  expect(after.filter(request => request.method === 'PUT')).toEqual([])
  await b.goto('/track')
  await expect(notes(b)).toHaveValue('Marzipan')

  await b.goto('/you')
  await expect(b.getByText('The copy is gone from the server.')).toBeVisible()
  await b.getByRole('button', { name: 'Make a new copy' }).click()
  await saved(b)
  const newCode = await b.locator('.code code').innerText()
  expect(newCode).not.toBe(code)

  const requests = [...(await sentByFirst()), ...(await sentBySecond())]
  const secrets = [...formsOf(code), ...formsOf(newCode), ...WORDS]
  for (const request of requests) {
    expectNone(request.all, secrets)
    expect(request.headers.cookie).toBeUndefined()
  }
  const toVault = requests.filter(request => request.url.includes('/api/vault'))
  expect(toVault.length).toBeGreaterThan(8)
  for (const request of toVault) {
    // The lookup id is in the header and nowhere in the address.
    expect(new URL(request.url).pathname + new URL(request.url).search).toBe('/api/vault')
    expect(request.headers.authorization).toMatch(/^Bearer [A-Za-z0-9_-]{43}$/)
  }
  // The record holds the bytes of each write, so the search above looked at them.
  const writes = toVault.filter(request => request.method === 'PUT')
  expect(writes.length).toBeGreaterThan(2)
  for (const write of writes) expect(write.bodyBytes).toBeGreaterThan(200)
  await first.close()
  await second.close()
})

const freePort = () =>
  new Promise<number>(done => {
    const server = createServer().listen(0, () => {
      const address = server.address()
      server.close(() => done(typeof address === 'object' && address ? address.port : 0))
    })
  })

test('a new device gets the Profile of the copy, also after it chose a year', async ({
  browser,
  errors,
}) => {
  errors.expect(NO_COPY_YET)
  const first = await (await browser.newContext()).newPage()
  await first.goto('/you')
  await about(first).fill('I like compilers')
  await about(first).blur()
  const code = await makeCode(first)
  const second = await (await browser.newContext()).newPage()
  await second.goto('/find')
  await second.getByLabel('Year you graduate').selectOption('2031')
  await useCode(second, code)
  await expect(second.getByText(/This device now has the copy/)).toBeVisible()
  await expect(about(second)).toHaveValue('I like compilers')
  await first.reload()
  await expect(about(first)).toHaveValue('I like compilers')
  await first.context().close()
  await second.context().close()
})

test('the row in the database holds nothing that can be read', async ({
  browser,
  errors,
}, info) => {
  errors.expect(NO_COPY_YET)
  test.skip(info.project.name !== 'desktop', 'one read of the database is enough')
  // A new database on a busy computer can take more than 20 seconds.
  test.setTimeout(120_000)
  // A server of its own, with its database in a folder that the test can open.
  const folder = info.outputPath('database')
  const port = await freePort()
  const server = spawn('node', ['dist/server/entry.mjs'], {
    env: { ...process.env, HOST: 'localhost', PORT: String(port), LOCAL_DB_DIR: folder },
    stdio: 'ignore',
  })
  const address = `http://localhost:${port}`
  let code = ''
  try {
    await expect
      .poll(
        () =>
          fetch(`${address}/api/health`).then(
            answer => answer.ok,
            () => false,
          ),
        {
          timeout: 60_000,
        },
      )
      .toBe(true)
    const context = await used(browser, address)
    const page = await context.newPage()
    code = await makeCode(page)
    await page.goto('/track')
    const write = put(page)
    await addNote(page, 'Marzipan')
    await write
    await context.close()
  } finally {
    server.kill()
    await once(server, 'exit')
  }

  const keys = await keysOf(readCode(code) ?? new Uint8Array())
  const database = await PGlite.create(folder)
  const { rows } = await database.query<{ id: Uint8Array; bytes: Uint8Array<ArrayBuffer> }>(
    'select * from vaults',
  )
  await database.close()
  expect(rows).toHaveLength(1)
  const [row] = rows
  if (!row) return
  expect(Buffer.from(row.id)).toEqual(createHash('sha256').update(keys.id).digest())

  const secrets = [...formsOf(code), ...WORDS, keys.lookup]
  expectNone(Buffer.from(row.bytes).toString('utf8'), secrets)
  expectNone(Buffer.from(row.id).toString('utf8'), secrets)
  // No other file of the database holds them, for example a log.
  for (const file of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (file.isFile()) {
      expectNone(readFileSync(`${file.parentPath}/${file.name}`).toString('latin1'), secrets)
    }
  }
  // It is the Vault of this test: the code opens it.
  const vault: Vault = JSON.parse(await unlock(new Uint8Array(row.bytes), keys))
  expect(vault.applications[0]).toMatchObject({ title: 'Zebrafinch Intern', notes: 'Marzipan' })
})

test('a write that meets another write reads again, and both changes stay', async ({
  browser,
  errors,
}) => {
  errors.expect(NO_COPY_YET)
  errors.expect(/412 \(Precondition Failed\) \S+\/api\/vault/)
  const first = await used(browser)
  const second = await browser.newContext()
  const a = await first.newPage()
  const b = await second.newPage()
  const code = await makeCode(a)
  await useCode(b, code)
  await expect(b.getByText('This device now has the copy.')).toBeVisible()
  await saved(b)

  // Hold the next write of the first device until the second one has written.
  let release = () => {}
  const wait = new Promise<void>(done => {
    release = done
  })
  let waiting = false
  await a.route('/api/vault', async route => {
    if (route.request().method() === 'PUT' && !waiting) {
      waiting = true
      await wait
    }
    await route.continue()
  })
  const answers: number[] = []
  a.on('response', response => {
    if (response.request().method() === 'PUT') answers.push(response.status())
  })

  await a.goto('/track')
  // Let the sync of the page end, so that the change alone starts the next one.
  await a.waitForLoadState('networkidle')
  await addNote(a, 'Marzipan')
  await expect.poll(() => waiting).toBe(true)
  const write = put(b)
  await about(b).fill('I like Pangolin work.')
  await write
  release()

  await expect.poll(() => answers).toEqual([412, 204])
  await a.goto('/you')
  await expect(about(a)).toHaveValue('I like Pangolin work.')
  await b.goto('/track')
  await expect(notes(b)).toHaveValue('Marzipan')
  await first.close()
  await second.close()
})

test('without a network the change stays, and it goes up when the network is back', async ({
  browser,
  errors,
}) => {
  errors.expect(NO_COPY_YET)
  const context = await used(browser)
  const page = await context.newPage()
  await makeCode(page)
  await context.setOffline(true)
  await about(page).fill('I like Juniper work.')
  await expect(page.getByText('No network. Your data is safe here.')).toBeVisible()
  const write = put(page)
  await context.setOffline(false)
  await write
  await saved(page)
  await context.close()
})

test('a server that refuses or fails a write loses nothing in the browser', async ({
  browser,
  errors,
}) => {
  errors.expect(NO_COPY_YET)
  errors.expect(/500 \(Internal Server Error\) \S+\/api\/vault/)
  errors.expect(/503 \(Service Unavailable\) \S+\/api\/vault/)
  errors.expect(/413 \(Payload Too Large\) \S+\/api\/vault/)
  const context = await used(browser)
  const page = await context.newPage()
  await makeCode(page)
  const refusals = [
    [503, 'The server has no room for the copy now.'],
    [413, 'Your data is over 512 KB'],
    [500, 'The server did not save the copy.'],
  ] as const
  for (const [status, words] of refusals) {
    await page.unroute('/api/vault')
    await page.route('/api/vault', route =>
      route.request().method() === 'PUT' ? route.fulfill({ status }) : route.continue(),
    )
    await about(page).fill(`I like Juniper work. ${status}`)
    await expect(page.getByText(words)).toBeVisible()
    await page.reload()
    await expect(about(page)).toHaveValue(`I like Juniper work. ${status}`)
  }
  await page.unroute('/api/vault')
  await page.reload()
  await saved(page)
  await context.close()
})

test('a delete that the server does not answer deletes nothing', async ({ browser, errors }) => {
  errors.expect(NO_COPY_YET)
  errors.expect(/ERR_FAILED \S+\/api\/vault/)
  errors.expect(/500 \(Internal Server Error\) \S+\/api\/vault/)
  const context = await used(browser)
  const page = await context.newPage()
  await makeCode(page)
  await page.route('/api/vault', route =>
    route.request().method() === 'DELETE' ? route.abort() : route.continue(),
  )
  await page.getByRole('button', { name: 'Delete all' }).click()
  await page.getByRole('button', { name: 'Yes, delete all' }).click()
  await expect(page.getByText('The server did not answer, so nothing is deleted.')).toBeVisible()
  expect((await held(page)).sort()).toEqual(['patra.copy', 'patra.vault'])

  // An answer that is not 'done' deletes nothing either.
  await page.unroute('/api/vault')
  await page.route('/api/vault', route =>
    route.request().method() === 'DELETE' ? route.fulfill({ status: 500 }) : route.continue(),
  )
  await page.getByRole('button', { name: 'Yes, delete all' }).click()
  await expect(page.getByText('The server did not answer, so nothing is deleted.')).toBeVisible()
  expect((await held(page)).sort()).toEqual(['patra.copy', 'patra.vault'])

  await page.unroute('/api/vault')
  await page.getByRole('button', { name: 'Yes, delete all' }).click()
  await expect(page.getByText('All your data is deleted.')).toBeVisible()
  expect(await held(page)).toEqual([])
  await context.close()
})

test('a wrong code and a changed copy change nothing here', async ({ browser, errors }) => {
  errors.expect(NO_COPY_YET)
  const first = await used(browser)
  const second = await used(browser)
  const a = await first.newPage()
  const code = await makeCode(a)
  const b = await second.newPage()

  await useCode(b, 'not a code')
  await expect(b.getByText('This is not a Vault Code.')).toBeVisible()
  await useCode(b, '00000-00000-00000-00000-000000')
  await expect(b.getByText('No copy has this code.')).toBeVisible()

  // One byte of the copy is not as the browser wrote it.
  await b.route('/api/vault', async route => {
    const response = await route.fetch()
    const body = await response.body()
    body[20] = (body[20] ?? 0) ^ 1
    await route.fulfill({ response, body })
  })
  await useCode(b, code)
  await expect(b.getByText('This browser cannot read the copy on the server.')).toBeVisible()
  expect(await held(b)).toEqual(['patra.vault'])
  await b.goto('/track')
  await expect(b.getByRole('heading', { name: 'Zebrafinch Intern' })).toBeVisible()
  await first.close()
  await second.close()
})

test('another site cannot use the route from a browser', async ({ request }) => {
  const answer = await request.fetch('/api/vault', {
    method: 'OPTIONS',
    headers: {
      origin: 'https://example.com',
      'access-control-request-method': 'DELETE',
      'access-control-request-headers': 'authorization',
    },
  })
  expect(answer.headers()['access-control-allow-origin']).toBeUndefined()
})
