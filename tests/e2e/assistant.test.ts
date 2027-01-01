// The whole way of a connection, with the real MCP client library as the app and a browser as
// the Student. The app is invented, and so is all that it writes.
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { PGlite } from '@electric-sql/pglite'
import {
  Client,
  type OAuthClientProvider,
  StreamableHTTPClientTransport,
  UnauthorizedError,
} from '@modelcontextprotocol/client'
import type { Page } from '@playwright/test'
import { keysOf, readCode, unlock } from '../../src/lib/vault-code.ts'
import { expect, test } from './fixtures.ts'

const NO_COPY_YET = /404 \(Not Found\) \S+\/api\/vault/

const FAKE = `http://localhost:${Number(process.env.E2E_PORT ?? 4390) + 1}`
const CLIENT_ID = `${FAKE}/assistant/client.json`
const CALLBACK = `${FAKE}/assistant/callback`

/** Invented words of the Vault. None may be in the database in a form that can be read. */
const NAME = 'Zebrafinch'
const NOTE = 'Pangolin will answer on Friday.'
const SIGNED = 'Kestrel'

const PROOF = 'https://github.com/invented/search-tool'
const FACT = "A search for 'rate limit' in the Quillbase docs shows the 2024 page first."
const LETTER = {
  kind: 'email',
  company: 'Quillbase',
  to: 'Asha',
  subject: 'Quillbase docs search',
  hook: { kind: 'bug', fact: FACT, url: 'https://quillbase.example/docs' },
  text: `Hi Asha,

${FACT} I built a small search tool that puts the newest page first: ${PROOF}. I can try the same on the Quillbase docs in my first week. I am free 20 hours a week now, and full time from May 2027 to July 2027. Who looks after search at Quillbase?

${SIGNED}`,
}

/** What an app keeps for one server. */
function invented() {
  let tokens: Parameters<OAuthClientProvider['saveTokens']>[0] | undefined
  let verifier = ''
  let found: Parameters<NonNullable<OAuthClientProvider['saveDiscoveryState']>>[0] | undefined
  let sentTo: URL | undefined
  const seen: string[] = []
  const provider: OAuthClientProvider = {
    redirectUrl: CALLBACK,
    clientMetadata: {
      client_name: 'Invented Assistant',
      redirect_uris: [CALLBACK],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    },
    state: () => 'state of the app',
    clientInformation: () => ({ client_id: CLIENT_ID }),
    tokens: () => tokens,
    saveTokens: next => {
      tokens = next
      seen.push(next.access_token, next.refresh_token ?? '')
    },
    redirectToAuthorization: url => {
      sentTo = url
    },
    saveCodeVerifier: value => {
      verifier = value
    },
    codeVerifier: () => verifier,
    saveDiscoveryState: state => {
      found = state
    },
    discoveryState: () => found,
  }
  return {
    provider,
    /** All tokens that the app ever got. */
    seen,
    tokens: () => tokens,
    spoil: () => {
      if (tokens) tokens = { ...tokens, access_token: randomBytes(32).toString('base64url') }
    },
    sentTo: () => {
      if (!sentTo) throw new Error('the app was not sent to the sign-in')
      return sentTo.href
    },
  }
}

const transportTo = (base: string, app: ReturnType<typeof invented>) =>
  new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { authProvider: app.provider })

/** The app finds no token, reads the metadata and sends the browser to the page Connect. */
async function startSignIn(base: string, app: ReturnType<typeof invented>) {
  const transport = transportTo(base, app)
  const client = new Client({ name: 'invented-app', version: '1.0.0' })
  await expect(client.connect(transport)).rejects.toThrow(UnauthorizedError)
  return transport
}

const answer = async (page: Page) => {
  await page.waitForURL(url => url.href.startsWith(`${CALLBACK}?`))
  return new URL(page.url()).searchParams
}

const connectButton = (page: Page) => page.getByRole('button', { name: 'Connect', exact: true })

async function call(client: Client, name: string, input: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: input })
  const [part] = result.content as { text: string }[]
  expect(result.isError, part?.text).toBeFalsy()
  return JSON.parse(part?.text ?? '')
}

const freePort = () =>
  new Promise<number>(done => {
    const probe = createServer().listen(0, () => {
      const { port } = probe.address() as { port: number }
      probe.close(() => done(port))
    })
  })

test('a browser without a Vault Code connects an app, which works until it is disconnected', async ({
  browser,
  errors,
}, info) => {
  errors.expect(NO_COPY_YET)
  test.skip(info.project.name !== 'desktop', 'one read of the database is enough')
  test.setTimeout(120_000)
  // A server of its own, with its database in a folder that the test can open.
  const folder = info.outputPath('database')
  const port = await freePort()
  const base = `http://localhost:${port}`
  const server = spawn('node', ['dist/server/entry.mjs'], {
    env: {
      ...process.env,
      HOST: 'localhost',
      PORT: String(port),
      LOCAL_DB_DIR: folder,
      FAKE_SOURCES: FAKE,
      FAKE_CLIENTS: FAKE,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let logs = ''
  server.stdout.on('data', data => {
    logs += data
  })
  server.stderr.on('data', data => {
    logs += data
  })
  const app = invented()
  const again = invented()
  let vaultCode = ''
  let code = ''
  let unused = ''
  try {
    await expect
      .poll(() =>
        fetch(base).then(
          r => r.status,
          () => 0,
        ),
      )
      .toBe(200)
    const context = await browser.newContext({ baseURL: base })
    const page = await context.newPage()

    const first = await startSignIn(base, app)
    await page.goto(app.sentTo())
    await expect(page.getByText('Invented Assistant wants to use your Patra data.')).toBeVisible()
    await expect(page.getByText('an app on this computer')).toBeVisible()
    // Without a Vault Code there is nothing to connect to.
    await expect(connectButton(page)).toHaveCount(0)
    await page.getByRole('button', { name: 'Make a Vault Code' }).click()
    await connectButton(page).click()
    const params = await answer(page)
    expect(params.get('state')).toBe('state of the app')
    expect(params.get('iss')).toBe(base)
    code = params.get('code') ?? ''
    await first.finishAuth(params)

    const client = new Client({ name: 'invented-app', version: '1.0.0' })
    await client.connect(transportTo(base, app))
    expect((await client.listTools()).tools).toHaveLength(8)

    await page.goto('/you')
    await page
      .getByLabel('Your name')
      .or(page.getByRole('heading', { name: 'You' }))
      .first()
      .waitFor()
    await page.getByRole('button', { name: 'Show the code' }).click()
    vaultCode = await page.locator('.code code').innerText()
    await expect(page.getByText('Invented Assistant')).toBeVisible()

    await call(client, 'refresh_openings')
    const found = await call(client, 'find_openings', { answer: 'ask' })
    const opening = found.openings[0]
    expect(opening.link).toMatch(/^https:/)
    expect((await call(client, 'find_programs')).programs).toHaveLength(20)
    expect((await call(client, 'track_opening', { link: opening.link })).added).toBe(true)
    await call(client, 'track_opening', {
      link: 'https://example.com/jobs/tamarind',
      title: `${NAME} Intern`,
      company: 'Quillwort Labs',
    })
    await call(client, 'change_tracked', { link: opening.link, add_note: NOTE })
    const rules = await call(client, 'letter_rules', { kind: 'email', opening: opening.link })
    expect(rules.draft_pack).toContain(opening.company)
    const saved = await call(client, 'save_letter', LETTER)
    expect(saved.saved, JSON.stringify(saved)).toBe(true)

    // An access token that is no longer good: the app refreshes on its own and goes on.
    const before = app.tokens()?.refresh_token
    app.spoil()
    const mine = await call(client, 'read_my_search')
    expect(mine.list).toHaveLength(2)
    expect(mine.letters).toHaveLength(1)
    expect(app.tokens()?.refresh_token).not.toBe(before)

    // The browser gets what the app wrote, through the Locked Copy.
    await page.goto('/track')
    await expect(page.getByText(`${NAME} Intern`).first()).toBeVisible()
    await page.goto(saved.link)
    await expect(page.getByLabel('Subject')).toHaveValue(LETTER.subject)

    await page.goto('/you')
    await page.getByRole('button', { name: 'Disconnect Invented Assistant' }).click()
    await expect(page.getByText('Invented Assistant is disconnected.')).toBeVisible()
    await expect(page.getByText('Nothing is connected.')).toBeVisible()
    await expect(client.callTool({ name: 'read_my_search', arguments: {} })).rejects.toThrow()
    for (const token of app.seen.filter(Boolean)) {
      const response = await fetch(`${base}/mcp`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}` },
      })
      expect(response.status).toBe(401)
    }

    // Leave a connection with its two tokens, and a code that no app took, for the look into
    // the database.
    const second = await startSignIn(base, again)
    await page.goto(again.sentTo())
    await connectButton(page).click()
    await second.finishAuth(await answer(page))
    const third = invented()
    await startSignIn(base, third)
    await page.goto(third.sentTo())
    await connectButton(page).click()
    unused = (await answer(page)).get('code') ?? ''
    await context.close()
  } finally {
    server.kill()
    await once(server, 'exit')
  }

  // Nothing secret is in the output of the server.
  const tokens = [...app.seen, ...again.seen].filter(Boolean)
  const secrets = [vaultCode, vaultCode.replaceAll('-', ''), code, unused, ...tokens]
  expect(tokens.length).toBeGreaterThanOrEqual(6)
  expect(unused).toHaveLength(43)
  for (const secret of [...secrets, NAME, NOTE, SIGNED]) expect(logs).not.toContain(secret)

  // And nothing of it is in the database.
  const database = await PGlite.create(folder)
  const values: unknown[] = []
  const { rows: tables } = await database.query<{ name: string }>(
    `select table_name as name from information_schema.tables where table_schema = 'public'`,
  )
  for (const { name } of tables) {
    const { rows } = await database.query<Record<string, unknown>>(`select * from "${name}"`)
    values.push(...rows.flatMap(row => Object.values(row)))
  }
  const { rows: kinds } = await database.query<{ kind: string }>(
    'select distinct kind from tokens order by kind',
  )
  const { rows: copies } = await database.query<{ bytes: Uint8Array<ArrayBuffer> }>(
    'select bytes from vaults',
  )
  await database.close()
  expect(copies).toHaveLength(1)
  // The rows that could give something away are there to be read.
  expect(kinds.map(({ kind }) => kind)).toEqual(['access', 'code', 'refresh'])

  const bytes = values.filter(value => value instanceof Uint8Array)
  const all = Buffer.concat(
    values.map(value =>
      value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value) ?? ''),
    ),
  )
  for (const text of [...secrets, NAME, NOTE, SIGNED]) expect(all.includes(text), text).toBe(false)
  // Nor as the bytes of a token or code.
  for (const secret of [code, unused, ...tokens]) {
    expect(all.includes(Buffer.from(secret, 'base64url'))).toBe(false)
  }
  const vaultBytes = readCode(vaultCode) ?? new Uint8Array(16)
  expect(all.includes(Buffer.from(vaultBytes))).toBe(false)
  // With the real code the copy opens, so the words are in it.
  const copy = copies[0]?.bytes ?? new Uint8Array()
  expect(await unlock(new Uint8Array(copy), await keysOf(vaultBytes))).toContain(NOTE)
  // With no value of the rows as a code it opens.
  for (const value of bytes) {
    for (const length of [16, 32]) {
      if (value.length < length) continue
      const keys = await keysOf(new Uint8Array(value.slice(0, length)))
      await expect(unlock(new Uint8Array(copy), keys)).rejects.toThrow()
    }
  }
})

/** A browser with a Vault Code, as the page You makes it. */
async function makeCode(page: Page) {
  await page.goto('/you')
  await page.getByRole('button', { name: 'Make a Vault Code' }).click()
  await expect(page.getByText(/^Saved on the server at/)).toBeVisible()
  return page.locator('.code code').innerText()
}

test('the code of another device connects, and Cancel says no', async ({
  browser,
  baseURL,
  errors,
}) => {
  errors.expect(NO_COPY_YET)
  const base = baseURL ?? ''
  const one = await browser.newContext()
  const vaultCode = await makeCode(await one.newPage())

  const other = await browser.newContext()
  const page = await other.newPage()
  const app = invented()
  const transport = await startSignIn(base, app)
  await page.goto(app.sentTo())
  await page.getByLabel('Or write the Vault Code from your other device').fill(vaultCode)
  await page.getByRole('button', { name: 'Use this code' }).click()
  await expect(connectButton(page)).toBeVisible()
  // The question fits a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)

  await page.getByRole('button', { name: 'Cancel' }).click()
  const params = await answer(page)
  expect(Object.fromEntries(params)).toEqual({
    error: 'access_denied',
    state: 'state of the app',
    iss: base,
  })

  await page.goto(app.sentTo())
  await connectButton(page).click()
  await transport.finishAuth(await answer(page))
  const client = new Client({ name: 'invented-app', version: '1.0.0' })
  await client.connect(transportTo(base, app))
  expect((await call(client, 'read_my_search')).list).toEqual([])
  await client.close()
  await one.close()
  await other.close()
})

test('a request that is wrong is said in words, and goes nowhere', async ({
  page,
  baseURL,
  errors,
}) => {
  errors.expect(/400 \(Bad Request\) \S+\/api\/connect/)
  const app = invented()
  await startSignIn(baseURL ?? '', app)
  const wrong = async (name: string, value: string, says: string) => {
    const url = new URL(app.sentTo())
    url.searchParams.set(name, value)
    await page.goto(url.href)
    await expect(page.getByText(says)).toBeVisible()
    await expect(page.getByRole('button')).toHaveCount(0)
    expect(page.url()).toBe(url.href)
  }
  await wrong('client_id', 'https://example.com/client.json', 'another app')
  await wrong('redirect_uri', 'https://example.com/take', 'does not accept')
  await wrong('code_challenge_method', 'plain', 'not complete')
  await wrong('resource', 'https://example.com/mcp', 'another site')
})
