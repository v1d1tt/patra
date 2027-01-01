import { expect, test } from 'vitest'
import { answerAddress, readConnectRequest } from '../../src/lib/connect-request.ts'

const ORIGIN = 'https://patra.example'
const good = {
  response_type: 'code',
  client_id: 'https://claude.ai/oauth/invented-client',
  redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
  code_challenge: 'a'.repeat(43),
  code_challenge_method: 'S256',
  resource: `${ORIGIN}/mcp`,
  state: 'one two',
}
const read = (part: Partial<Record<keyof typeof good, string | undefined>> = {}, more = '') => {
  const query = new URLSearchParams(
    Object.entries({ ...good, ...part }).filter(
      (pair): pair is [string, string] => pair[1] !== undefined,
    ),
  )
  return readConnectRequest(`?${query}${more}`, ORIGIN)
}

test('a complete request is read', () => {
  expect(read()).toEqual({
    clientId: good.client_id,
    redirectUri: good.redirect_uri,
    challenge: good.code_challenge,
    resource: good.resource,
    state: 'one two',
  })
  expect(read({ state: undefined })?.state).toBeNull()
  // This server has one resource, so it is clear which one an app without it means.
  expect(read({ resource: undefined })?.resource).toBe(good.resource)
})

test.each([
  ['another response type', { response_type: 'token' }],
  ['no response type', { response_type: undefined }],
  ['a plain challenge', { code_challenge_method: 'plain' }],
  ['no method', { code_challenge_method: undefined }],
  ['a short challenge', { code_challenge: 'a'.repeat(42) }],
  ['an empty resource', { resource: '' }],
  ['another server', { resource: 'https://example.com/mcp' }],
  ['another path', { resource: `${ORIGIN}/mcp/` }],
  ['no client', { client_id: undefined }],
  ['no address for the answer', { redirect_uri: undefined }],
])('a request with %s is refused', (_, part) => {
  expect(read(part)).toBeNull()
})

test('a parameter that is there twice is refused', () => {
  expect(read({}, '&redirect_uri=https%3A%2F%2Fexample.com')).toBeNull()
})

test('the answer carries the state and the name of this server', () => {
  const asked = read()
  if (!asked) throw new Error('not read')
  const answer = new URL(answerAddress(asked, { code: 'abc' }, ORIGIN))
  expect(answer.origin + answer.pathname).toBe(good.redirect_uri)
  expect(Object.fromEntries(answer.searchParams)).toEqual({
    code: 'abc',
    state: 'one two',
    iss: ORIGIN,
  })
  const cancel = new URL(
    answerAddress({ ...asked, state: null }, { error: 'access_denied' }, ORIGIN),
  )
  expect(Object.fromEntries(cancel.searchParams)).toEqual({ error: 'access_denied', iss: ORIGIN })
})
