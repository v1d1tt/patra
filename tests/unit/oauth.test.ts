// The routes of the sign-in, as a stranger can call them.
import { createHash, randomBytes } from 'node:crypto'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { base64url, keysOf, lock, newCode, readCode } from '../../src/lib/vault-code.ts'
import { LIVES, MOST_CONNECTIONS } from '../../src/server/connections.ts'
import { type Db, openLocal } from '../../src/server/db.ts'
import { allow, connections, discovery, end, token, who } from '../../src/server/oauth.ts'
import { rowIdOf } from '../../src/server/vaults.ts'

const ORIGIN = 'https://patra.example'
const RESOURCE = `${ORIGIN}/mcp`
const CLIENT = 'https://claude.ai/oauth/invented-client'
const BACK = 'https://claude.ai/api/mcp/auth_callback'

let db: Db
beforeEach(async () => {
  db = await openLocal('memory://')
  vi.stubGlobal('fetch', (address: string) =>
    Promise.resolve(
      Response.json({
        client_id: address,
        client_name: 'Invented Assistant',
        redirect_uris: [BACK],
      }),
    ),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** A Student with a Locked Copy on the server. */
async function student() {
  const code = newCode()
  const keys = await keysOf(readCode(code) ?? new Uint8Array())
  await db.query('insert into vaults (id, bytes) values ($1, $2)', [
    rowIdOf(keys.id),
    Buffer.alloc(40),
  ])
  return { code, lookup: keys.lookup }
}
type Student = Awaited<ReturnType<typeof student>>

/** What the page /connect sends. */
async function consent(who_: Student) {
  const code = randomBytes(32)
  const verifier = randomBytes(32).toString('base64url')
  const keys = await keysOf(new Uint8Array(code))
  return {
    code: code.toString('base64url'),
    verifier,
    body: {
      id: keys.lookup,
      locked: base64url(await lock(who_.code, keys)),
      client_id: CLIENT,
      redirect_uri: BACK,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      resource: RESOURCE,
    } as Record<string, unknown>,
  }
}

const post = (lookup: string | null, body: unknown) =>
  allow(
    db,
    new Request(`${ORIGIN}/api/connect`, {
      method: 'POST',
      headers: lookup ? { authorization: `Bearer ${lookup}` } : {},
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  )

const ask = (
  form: Record<string, string> | string,
  type = 'application/x-www-form-urlencoded;charset=UTF-8',
) =>
  token(
    db,
    new Request(`${ORIGIN}/api/token`, {
      method: 'POST',
      headers: { 'content-type': type },
      body: typeof form === 'string' ? form : new URLSearchParams(form).toString(),
    }),
  )

/** A code that the Student allowed, and the form that changes it for tokens. */
async function allowed(who_?: Student) {
  const person = who_ ?? (await student())
  const { code, verifier, body } = await consent(person)
  expect((await post(person.lookup, body)).status).toBe(201)
  return {
    person,
    form: {
      grant_type: 'authorization_code',
      code,
      client_id: CLIENT,
      redirect_uri: BACK,
      code_verifier: verifier,
      resource: RESOURCE,
    },
  }
}

const errorOf = async (response: Response) => {
  expect(response.headers.get('cache-control')).toBe('no-store')
  return [response.status, ((await response.json()) as { error: string }).error]
}
const rows = async () =>
  (await db.query<{ n: number }>('select count(*)::int as n from connections'))[0]?.n

test('the two documents say the same issuer, with no slash at its end', async () => {
  const read = async (path: string) => {
    const response = discovery(new Request(`${ORIGIN}${path}`))
    expect(response.status, path).toBe(200)
    return (await response.json()) as Record<string, unknown>
  }
  const server = await read('/.well-known/oauth-authorization-server')
  expect(server).toMatchObject({
    issuer: ORIGIN,
    authorization_endpoint: `${ORIGIN}/connect`,
    token_endpoint: `${ORIGIN}/api/token`,
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true,
  })
  expect(server).not.toHaveProperty('registration_endpoint')
  expect(server).not.toHaveProperty('scopes_supported')
  for (const path of [
    '/.well-known/oauth-protected-resource',
    '/.well-known/oauth-protected-resource/mcp',
  ]) {
    expect(await read(path), path).toMatchObject({
      resource: RESOURCE,
      authorization_servers: [ORIGIN],
    })
  }
})

test('who asks: a client of the list, or why not', async () => {
  const get = (client: string, back: string) =>
    who(
      new Request(
        `${ORIGIN}/api/connect?${new URLSearchParams({ client_id: client, redirect_uri: back })}`,
      ),
    )
  const good = await get(CLIENT, BACK)
  expect(await good.json()).toMatchObject({ name: 'Invented Assistant', host: 'claude.ai' })
  expect((await get('https://example.com/client', BACK)).status).toBe(400)
  expect((await get(CLIENT, 'https://example.com/take')).status).toBe(400)
})

test.each([
  ['a resource of another server', { resource: 'https://example.com/mcp' }],
  ['a client that is not on the list', { client_id: 'https://example.com/client' }],
  ['an address that the client does not name', { redirect_uri: 'https://example.com/take' }],
  ['a challenge that is not S256', { code_challenge: 'plain' }],
  ['locked bytes of another length', { locked: 'A'.repeat(400) }],
  ['a field too many', { name: 'Claude' }],
  ['no id', { id: undefined }],
])('Connect keeps nothing for %s', async (_, wrong) => {
  const person = await student()
  const { body } = await consent(person)
  expect((await post(person.lookup, { ...body, ...wrong })).status).toBe(400)
  expect(await rows()).toBe(0)
})

test('Connect wants a lookup id with a copy, a short body and at most 10 connections', async () => {
  const person = await student()
  const { body } = await consent(person)
  expect((await post(null, body)).status).toBe(401)
  expect((await post(person.lookup, 'not JSON')).status).toBe(400)
  expect((await post(person.lookup, { ...body, pad: 'x'.repeat(9000) })).status).toBe(400)
  expect((await post(randomBytes(32).toString('base64url'), body)).status).toBe(404)
  expect(await rows()).toBe(0)
  for (let i = 0; i < MOST_CONNECTIONS; i++) await allowed(person)
  expect((await post(person.lookup, (await consent(person)).body)).status).toBe(409)
  expect(await rows()).toBe(MOST_CONNECTIONS)
})

test('a code gives two tokens that are not stored anywhere on the way', async () => {
  const { form } = await allowed()
  const response = await ask(form)
  expect(response.status).toBe(200)
  expect(response.headers.get('cache-control')).toBe('no-store')
  const tokens = (await response.json()) as Record<string, string>
  expect(tokens).toMatchObject({ token_type: 'Bearer', expires_in: LIVES.access })
  const again = await ask({
    grant_type: 'refresh_token',
    refresh_token: tokens.refresh_token ?? '',
    client_id: CLIENT,
    resource: RESOURCE,
  })
  expect(again.status).toBe(200)
  const last = (await again.json()) as Record<string, string>
  // An app may leave the resource out.
  const without = await ask({
    grant_type: 'refresh_token',
    refresh_token: last.refresh_token ?? '',
    client_id: CLIENT,
  })
  expect(without.status).toBe(200)
})

test.each([
  ['another verifier', { code_verifier: 'x'.repeat(43) }],
  ['no verifier', { code_verifier: '' }],
  ['another client', { client_id: 'https://claude.ai/oauth/other' }],
  ['another redirect address', { redirect_uri: 'https://claude.ai/other' }],
  ['another code', { code: randomBytes(32).toString('base64url') }],
])('the token route gives nothing for %s', async (_, wrong) => {
  const { form } = await allowed()
  expect(await errorOf(await ask({ ...form, ...wrong }))).toEqual([400, 'invalid_grant'])
})

test('the token route refuses a wrong request before it uses the code', async () => {
  const { form } = await allowed()
  const text = new URLSearchParams(form).toString()
  expect(await errorOf(await ask({ ...form, resource: 'https://example.com/mcp' }))).toEqual([
    400,
    'invalid_target',
  ])
  expect(await errorOf(await ask({ ...form, grant_type: 'client_credentials' }))).toEqual([
    400,
    'unsupported_grant_type',
  ])
  expect(await errorOf(await ask(`${text}&code=${form.code}`))).toEqual([400, 'invalid_request'])
  expect(await errorOf(await ask(JSON.stringify(form), 'application/json'))).toEqual([
    400,
    'invalid_request',
  ])
  expect(await errorOf(await ask(`${text}&pad=${'x'.repeat(9000)}`))).toEqual([
    400,
    'invalid_request',
  ])
  // The code is still good.
  expect((await ask(form)).status).toBe(200)
})

test('a broken database gives server_error, and the log says only the kind of the error', async () => {
  const { form } = await allowed()
  const said = vi.spyOn(console, 'error').mockImplementation(() => {})
  db = {
    query: () => Promise.reject(new TypeError(`broken at ${form.code} ${form.code_verifier}`)),
  }
  expect(await errorOf(await ask(form))).toEqual([500, 'server_error'])
  expect(said.mock.calls).toEqual([['token: TypeError']])
})

test('the list and Disconnect need the lookup id of the copy that owns the connection', async () => {
  const { form, person } = await allowed()
  await ask(form)
  const other = await student()
  const list = async (lookup: string | null) => {
    const headers: Record<string, string> = lookup ? { authorization: `Bearer ${lookup}` } : {}
    return connections(db, new Request(`${ORIGIN}/api/connections`, { headers }))
  }
  const disconnect = (lookup: string | null, id: string) => {
    const headers: Record<string, string> = lookup ? { authorization: `Bearer ${lookup}` } : {}
    return end(db, new Request(`${ORIGIN}/api/connections?id=${id}`, { method: 'DELETE', headers }))
  }
  expect((await list(null)).status).toBe(401)
  expect(await (await list(other.lookup)).json()).toEqual([])
  const [one] = (await (await list(person.lookup)).json()) as { id: string }[]
  expect((await disconnect(null, one?.id ?? '')).status).toBe(401)
  expect((await disconnect(person.lookup, 'all')).status).toBe(400)
  expect((await disconnect(other.lookup, one?.id ?? '')).status).toBe(204)
  expect(await rows()).toBe(1)
  expect((await disconnect(person.lookup, one?.id ?? '')).status).toBe(204)
  expect(await rows()).toBe(0)
})
