// Who asks to connect. A client names itself with the address of its Client ID Metadata
// Document. The server reads the document, and accepts only the addresses for the answer that
// the document lists.
import { z } from 'zod'

/**
 * The hosts of the documents, and of the answers that go over the internet. This list is also
 * what stops a stranger from sending the server to another address.
 */
const HOSTS = ['https://claude.ai', 'https://chatgpt.com']
const LOOPBACK = ['localhost', '127.0.0.1', '[::1]']
const BIGGEST = 64 * 1024
const WAIT = 5000

/** Tests put their own host in place of the two. A build for Vercel leaves this out. */
const hosts = () => (__LOCAL_DB__ && process.env.FAKE_CLIENTS ? [process.env.FAKE_CLIENTS] : HOSTS)

const metadata = z.object({
  client_id: z.string(),
  client_name: z.string().trim().min(1).max(100),
  redirect_uris: z.array(z.string()).max(50),
})

export interface Client {
  name: string
  /** The host that gets the answer. */
  host: string
  /** The answer goes to a program on the computer of the Student. */
  local: boolean
}

export type Refusal = { why: string }

const NOT_ON_LIST = 'Patra connects only Claude and ChatGPT. This request is from another app.'
const NO_DOCUMENT = 'Patra cannot read the description of the app. Start again in your app.'
const OTHER_BACK = 'The app asks Patra to send the answer to an address that Patra does not accept.'

/** The address as a URL, when it is written as a URL writes it and holds no name and no '#'. */
function plainUrl(address: string): URL | null {
  if (!URL.canParse(address)) return null
  const url = new URL(address)
  return url.href === address && !url.username && !url.password && !url.hash ? url : null
}

const isLoopback = (url: URL) => url.protocol === 'http:' && LOOPBACK.includes(url.hostname)

const withoutPort = (url: URL) => {
  const copy = new URL(url)
  copy.port = ''
  return copy.href
}

/**
 * May the answer go to this address? It must be in the list of the document. A program on a
 * computer takes any free port (RFC 8252). An address on the internet must also be on one of
 * the hosts: a file that someone else could put on such a host does not get a code.
 */
function accepted(back: URL, address: string, listed: string[]): boolean {
  if (!isLoopback(back)) return hosts().includes(back.origin) && listed.includes(address)
  return listed.some(one => {
    const url = plainUrl(one)
    return url !== null && isLoopback(url) && withoutPort(url) === withoutPort(back)
  })
}

/** The text of the document, or null: no redirect, 5 seconds and 64 KB at most. */
async function read(address: string): Promise<string | null> {
  try {
    const response = await fetch(address, {
      headers: { accept: 'application/json', 'user-agent': 'internship-reader/1.0' },
      redirect: 'manual',
      signal: AbortSignal.timeout(WAIT),
    })
    if (response.status !== 200) {
      await response.body?.cancel()
      return null
    }
    const parts: Uint8Array[] = []
    let size = 0
    for await (const part of response.body ?? []) {
      size += part.length
      if (size > BIGGEST) return null
      parts.push(part)
    }
    return Buffer.concat(parts).toString('utf8')
  } catch {
    return null
  }
}

/** The client of a request to connect, or why the server does not accept it. */
export async function readClient(clientId: string, redirectUri: string): Promise<Client | Refusal> {
  const id = plainUrl(clientId)
  if (!id || !hosts().includes(id.origin) || id.pathname === '/' || id.search) {
    return { why: NOT_ON_LIST }
  }
  const back = plainUrl(redirectUri)
  if (!back) return { why: OTHER_BACK }
  let found: z.infer<typeof metadata> | undefined
  try {
    found = metadata.safeParse(JSON.parse((await read(clientId)) ?? '')).data
  } catch {
    // Not JSON.
  }
  if (!found || found.client_id !== clientId) return { why: NO_DOCUMENT }
  if (!accepted(back, redirectUri, found.redirect_uris)) return { why: OTHER_BACK }
  return { name: found.client_name, host: back.host, local: isLoopback(back) }
}
