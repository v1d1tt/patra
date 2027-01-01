/*
  The one place that fetches. It is polite (a pause between two requests to one host), it
  takes only https from the host that was asked, and it stops a very large answer.
*/
const WAIT = 20_000
const AGAIN_AFTER = 2_000
/** The largest board with all its texts was 12 MB. */
const BIGGEST = 30_000_000
/** One request a second for one host. Ashby may get two. */
const PAUSE: Record<string, number> = { 'api.ashbyhq.com': 500 }

const free = new Map<string, number>()

function sleep(time: number, signal: AbortSignal) {
  return new Promise<void>((done, fail) => {
    signal.throwIfAborted()
    const stop = () => {
      clearTimeout(timer)
      fail(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop)
      done()
    }, time)
    signal.addEventListener('abort', stop, { once: true })
  })
}

async function turn(host: string, signal: AbortSignal) {
  const now = Date.now()
  const at = Math.max(now, free.get(host) ?? 0)
  free.set(host, at + (PAUSE[host] ?? 1000))
  if (at > now) await sleep(at - now, signal)
}

/** A host said no, with this status. */
export class Refused extends Error {
  constructor(
    readonly status: number,
    host: string,
  ) {
    super(`${host} answered ${status}`)
  }
}

async function textOf(response: Response, limit: number, host: string): Promise<string> {
  const decoder = new TextDecoder()
  let size = 0
  let text = ''
  for await (const part of response.body ?? []) {
    size += part.length
    if (size > limit) throw new Error(`${host} sent too much`)
    text += decoder.decode(part, { stream: true })
  }
  return text + decoder.decode()
}

export interface Ask {
  accept?: string
  limit?: number
  /** Which addresses may be asked, also after a redirect. Without it: https on the same host. */
  may?: (url: URL) => boolean
}

/** Read one address. One more try when the host is busy, then an error. */
export async function getText(
  address: string,
  signal: AbortSignal,
  { accept = 'application/json', limit = BIGGEST, may }: Ask = {},
): Promise<string> {
  const start = new URL(address)
  const allowed = may ?? (url => url.protocol === 'https:' && url.host === start.host)
  // The tests have one stand-in for all hosts, and it needs no pause.
  const fake = process.env.FAKE_SOURCES
  let url = start
  for (let hops = 0, tries = 0; hops < 3 && tries < 2; ) {
    if (!allowed(url)) throw new Error(`${url.host} is not on the list`)
    if (!fake) await turn(url.host, signal)
    const real = fake ? `${fake}/${url.host}${url.pathname}${url.search}` : url.href
    const response = await fetch(real, {
      headers: { accept, 'user-agent': 'internship-reader/1.0' },
      redirect: 'manual',
      signal: AbortSignal.any([signal, AbortSignal.timeout(WAIT)]),
    })
    if (response.ok) return textOf(response, limit, url.host)
    await response.body?.cancel()
    const next = response.headers.get('location')
    if (response.status >= 300 && response.status < 400 && next) {
      url = new URL(next, url)
      hops++
    } else if (tries === 0 && (response.status === 429 || response.status >= 500)) {
      await sleep(AGAIN_AFTER, signal)
      tries++
    } else throw new Refused(response.status, url.host)
  }
  throw new Error(`${url.host} sends in circles`)
}

export const getJson = async (address: string, signal: AbortSignal): Promise<unknown> =>
  JSON.parse(await getText(address, signal))
