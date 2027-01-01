// The sign-in of an Assistant: OAuth 2.1 with PKCE (docs/adr/0004). The page /connect is the
// authorization endpoint. Nothing here writes a code, a token or a lookup id to a log.
import { oauthMetadataResponse } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { readClient } from './clients.ts'
import {
  createCode,
  disconnect,
  exchangeCode,
  LIVES,
  listConnections,
  refreshTokens,
} from './connections.ts'
import type { Db } from './db.ts'
import { bodyUpTo, rowId } from './vaults.ts'

/**
 * The issuer is the origin of the request, with no slash at its end. It is the same text in the
 * metadata and in `iss`.
 */
export const issuerOf = (request: Request) => new URL(request.url).origin
/** The address that a client adds, and that its tokens are for. */
export const resourceOf = (issuer: string) => `${issuer}/mcp`
export const resourceMetadataOf = (issuer: string) =>
  `${issuer}/.well-known/oauth-protected-resource/mcp`

const RESOURCE_ROOT = '/.well-known/oauth-protected-resource'

/** The two documents that a client reads before it signs in. */
export function discovery(request: Request): Response {
  const issuer = issuerOf(request)
  const url = new URL(request.url)
  // A client also looks at the root for the document of /mcp. It is the only one.
  if (url.pathname.replace(/\/$/, '') === RESOURCE_ROOT) url.pathname = `${RESOURCE_ROOT}/mcp`
  const asked = new Request(url, { method: request.method, headers: request.headers })
  const answer = oauthMetadataResponse(asked, {
    resourceServerUrl: new URL(resourceOf(issuer)),
    resourceName: 'Patra',
    oauthMetadata: {
      issuer,
      authorization_endpoint: `${issuer}/connect`,
      token_endpoint: `${issuer}/api/token`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      client_id_metadata_document_supported: true,
      authorization_response_iss_parameter_supported: true,
    },
  })
  return answer ?? new Response('Not found', { status: 404 })
}

const json = (status: number, body: unknown, headers?: Record<string, string>) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } })
const why = (status: number, text: string) => json(status, { why: text })
const empty = (status: number) =>
  new Response(null, { status, headers: { 'cache-control': 'no-store' } })

/** GET /api/connect: who asks, for the page /connect. */
export async function who(request: Request): Promise<Response> {
  const asked = new URL(request.url).searchParams
  const client = await readClient(asked.get('client_id') ?? '', asked.get('redirect_uri') ?? '')
  return json('why' in client ? 400 : 200, client)
}

const base64url = (letters: number) => z.string().regex(new RegExp(`^[A-Za-z0-9_-]{${letters}}$`))
/** An IV, the 30 letters of a Vault Code and a tag are 58 bytes. */
const LOCKED_LETTERS = 78

const consent = (issuer: string) =>
  z.strictObject({
    /** The lookup id of the code. */
    id: base64url(43),
    locked: base64url(LOCKED_LETTERS),
    client_id: z.string().max(2048),
    redirect_uri: z.string().max(2048),
    code_challenge: base64url(43),
    resource: z.literal(resourceOf(issuer)),
  })

/** POST /api/connect: the Student pressed 'Connect'. Keep the code of the browser. */
export async function allow(db: Db, request: Request): Promise<Response> {
  const vault = rowId(request)
  if (!vault) return why(401, 'Send the lookup id of the copy.')
  let body: unknown
  try {
    body = JSON.parse((await bodyUpTo(request, 8192))?.toString('utf8') ?? '')
  } catch {
    // Not JSON, or too large. The check below refuses it.
  }
  const asked = consent(issuerOf(request)).safeParse(body).data
  if (!asked) return why(400, 'The request to connect is not complete. Start again in your app.')
  const client = await readClient(asked.client_id, asked.redirect_uri)
  if ('why' in client) return json(400, client)
  const made = await createCode(db, vault, {
    client: asked.client_id,
    name: client.name,
    id: Buffer.from(asked.id, 'base64url'),
    locked: Buffer.from(asked.locked, 'base64url'),
    challenge: asked.code_challenge,
    redirectUri: asked.redirect_uri,
  })
  if (made === 'no copy') return why(404, 'The server has no copy of your data.')
  if (made === 'full') {
    return why(409, 'You have 10 connections. Disconnect one on the page You, then try again.')
  }
  return empty(201)
}

/** An error of the token endpoint, in the form of RFC 6749. */
const refuse = (error: string, description: string, status = 400) =>
  json(status, { error, error_description: description }, { pragma: 'no-cache' })

/** POST /api/token: a code or a refresh token becomes two new tokens. */
export async function token(db: Db, request: Request): Promise<Response> {
  const type = request.headers.get('content-type')?.toLowerCase() ?? ''
  const body = type.startsWith('application/x-www-form-urlencoded')
    ? await bodyUpTo(request, 8192)
    : null
  if (!body) return refuse('invalid_request', 'Send a short form.')
  const form = new URLSearchParams(body.toString('utf8'))
  if (new Set(form.keys()).size !== form.size) {
    return refuse('invalid_request', 'A parameter is there twice.')
  }
  const value = (name: string) => form.get(name) ?? ''
  const grant = value('grant_type')
  if (grant !== 'authorization_code' && grant !== 'refresh_token') {
    return refuse('unsupported_grant_type', 'Use authorization_code or refresh_token.')
  }
  // Each grant is for /mcp already, so an app may leave the resource out. Another one is refused.
  const resource = resourceOf(issuerOf(request))
  if ((form.get('resource') ?? resource) !== resource) {
    return refuse('invalid_target', 'The resource must be the address of /mcp on this server.')
  }
  try {
    const tokens =
      grant === 'refresh_token'
        ? await refreshTokens(db, value('refresh_token'), value('client_id'))
        : await exchangeCode(db, {
            code: value('code'),
            client: value('client_id'),
            redirectUri: value('redirect_uri'),
            verifier: value('code_verifier'),
          })
    if (!tokens) return refuse('invalid_grant', 'This grant is not good. Connect again.')
    const answer = {
      access_token: tokens.access,
      token_type: 'Bearer',
      expires_in: LIVES.access,
      refresh_token: tokens.refresh,
    }
    return json(200, answer, { pragma: 'no-cache' })
  } catch (error) {
    // Only the kind of the error: its text could hold a value of the request.
    console.error(`token: ${error instanceof Error ? error.name : 'unknown'}`)
    return refuse('server_error', 'Patra could not do this now.', 500)
  }
}

/** GET /api/connections: the connections of one Vault, for the page You. */
export async function connections(db: Db, request: Request): Promise<Response> {
  const vault = rowId(request)
  if (!vault) return why(401, 'Send the lookup id of the copy.')
  return json(200, await listConnections(db, vault))
}

/** DELETE /api/connections?id=: end one connection. */
export async function end(db: Db, request: Request): Promise<Response> {
  const vault = rowId(request)
  if (!vault) return why(401, 'Send the lookup id of the copy.')
  const id = z.uuid().safeParse(new URL(request.url).searchParams.get('id')).data
  if (!id) return why(400, 'Send the id of the connection.')
  await disconnect(db, vault, id)
  return empty(204)
}
