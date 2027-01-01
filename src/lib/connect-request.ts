// The request that an Assistant sends the browser of the Student to the page Connect with, and
// the address of the answer. The server checks the client and its address again.

export interface ConnectRequest {
  clientId: string
  redirectUri: string
  /** The PKCE challenge. */
  challenge: string
  /** The address that the tokens are for. */
  resource: string
  /** Goes back as it came. */
  state: string | null
}

/** Null for a request that is not complete, has a parameter twice, or is for another server. */
export function readConnectRequest(search: string, origin: string): ConnectRequest | null {
  const query = new URLSearchParams(search)
  if (new Set(query.keys()).size !== query.size) return null
  const value = (name: string) => query.get(name) ?? ''
  const asked = {
    clientId: value('client_id'),
    redirectUri: value('redirect_uri'),
    challenge: value('code_challenge'),
    // This server has one resource, so an app may leave it out.
    resource: query.get('resource') ?? `${origin}/mcp`,
    state: query.get('state'),
  }
  const good =
    value('response_type') === 'code' &&
    value('code_challenge_method') === 'S256' &&
    /^[A-Za-z0-9_-]{43}$/.test(asked.challenge) &&
    asked.resource === `${origin}/mcp` &&
    asked.clientId &&
    asked.redirectUri
  return good ? asked : null
}

/**
 * The address that the browser goes to with the answer. Give it only an address that the
 * server accepted. `iss` names this server, so that the app knows who answered (RFC 9207).
 */
export function answerAddress(
  asked: ConnectRequest,
  answer: { code: string } | { error: 'access_denied' },
  origin: string,
): string {
  const url = new URL(asked.redirectUri)
  for (const [name, value] of Object.entries(answer)) url.searchParams.set(name, value)
  if (asked.state !== null) url.searchParams.set('state', asked.state)
  url.searchParams.set('iss', origin)
  return url.href
}
