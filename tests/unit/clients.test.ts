import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { readClient } from '../../src/server/clients.ts'

const ID = 'https://claude.ai/oauth/invented-client'
const BACK = 'https://claude.ai/api/mcp/auth_callback'
const document = (part: object = {}) => ({
  client_id: ID,
  client_name: 'Invented Assistant',
  redirect_uris: [BACK, 'http://localhost/callback', 'http://127.0.0.1/callback'],
  ...part,
})

let answer: () => Response
const asked = vi.fn((_: string, __: RequestInit) => Promise.resolve(answer()))
beforeEach(() => {
  asked.mockClear()
  answer = () => Response.json(document())
  vi.stubGlobal('fetch', asked)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

test('a client of the list is named with the host that gets the answer', async () => {
  expect(await readClient(ID, BACK)).toEqual({
    name: 'Invented Assistant',
    host: 'claude.ai',
    local: false,
  })
  const [address, options] = asked.mock.calls[0] ?? []
  expect(address).toBe(ID)
  expect(options?.redirect).toBe('manual')
  expect(options?.signal).toBeInstanceOf(AbortSignal)
})

test('a program on the computer may use any port', async () => {
  for (const back of [
    'http://localhost:3118/callback',
    'http://127.0.0.1:50000/callback',
    'http://localhost/callback',
  ]) {
    expect(await readClient(ID, back), back).toMatchObject({ local: true })
  }
  const listed = ['http://[::1]/callback']
  answer = () => Response.json(document({ redirect_uris: listed }))
  expect(await readClient(ID, 'http://[::1]:8/callback')).toMatchObject({ local: true })
})

test.each([
  'https://example.com/oauth/client',
  'http://claude.ai/oauth/invented-client',
  'https://claude.ai.example.com/client',
  'https://claude.ai:444/client',
  'https://user@claude.ai/client',
  'https://claude.ai/oauth/client?next=1',
  'https://claude.ai/oauth/client#part',
  'https://claude.ai/oauth/../client',
  'https://claude.ai/',
  'https://claude.ai',
  'http://169.254.169.254/latest',
  'not an address',
])('the server does not go to %s', async id => {
  expect(await readClient(id, BACK)).toHaveProperty('why')
  expect(asked).not.toHaveBeenCalled()
})

test.each([
  'https://claude.ai/other',
  `${BACK}/`,
  `${BACK}?a=1`,
  `${BACK}#a`,
  'http://localhost:3118/other',
  'http://localhost:3118/callback?a=1',
  'https://localhost:3118/callback',
  'http://[::1]:3118/callback',
  'http://example.com:3118/callback',
  'javascript:alert(1)',
  '',
])('the answer does not go to %s', async back => {
  expect(await readClient(ID, back)).toHaveProperty('why')
})

test('a listed address on another host, or with a script, gets nothing', async () => {
  const listed = ['https://example.com/take', 'javascript:alert(1)', 'http://example.com/take']
  answer = () => Response.json(document({ redirect_uris: listed }))
  for (const back of listed) expect(await readClient(ID, back), back).toHaveProperty('why')
})

test.each([
  ['names another client_id', () => Response.json(document({ client_id: `${ID}2` }))],
  ['has no name', () => Response.json(document({ client_name: '' }))],
  ['has no list', () => Response.json(document({ redirect_uris: undefined }))],
  ['is not JSON', () => new Response('<html>')],
  ['is not there', () => new Response('no', { status: 404 })],
  ['sends the server on', () => new Response(null, { status: 302, headers: { location: ID } })],
  ['is too large', () => Response.json(document({ more: 'a'.repeat(64 * 1024) }))],
])('a document that %s is refused', async (_, made) => {
  answer = made
  expect(await readClient(ID, BACK)).toHaveProperty('why')
})

test('a document that does not answer is refused', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new DOMException('late', 'TimeoutError')))
  expect(await readClient(ID, BACK)).toHaveProperty('why')
})

test('the tests put their own host in place of the two', async () => {
  vi.stubEnv('FAKE_CLIENTS', 'http://localhost:9')
  expect(await readClient(ID, BACK)).toHaveProperty('why')
  expect(asked).not.toHaveBeenCalled()
  const own = 'http://localhost:9/client.json'
  answer = () => Response.json(document({ client_id: own }))
  expect(await readClient(own, 'http://localhost:3/callback')).toMatchObject({ local: true })
})
