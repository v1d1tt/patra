// The Student's own TinyFish key. It stays in this browser and goes only to TinyFish: never to
// our server (docs/adr/0001), never into the Vault, and never into an address.
import { signal } from '@preact/signals'
import type { Found } from '../lib/found.ts'
import { agentFound, agentRequest, dollars, fetched, searchResults } from '../lib/search.ts'
import { z } from '../lib/zod.ts'

const AGENT = 'https://agent.tinyfish.ai/v1'
const SEARCH = 'https://api.search.tinyfish.ai/'
const FETCH = 'https://api.fetch.tinyfish.ai/'

/** Its own name, outside the Vault: a Locked Copy or a saved file never holds it. */
const KEY_NAME = 'patra.tinyfish-key'

const saved = () => localStorage.getItem(KEY_NAME) ?? ''
export const tinyfishKey = signal(saved())

window.addEventListener('storage', event => {
  if (event.key === KEY_NAME || event.key === null) tinyfishKey.value = saved()
})

/** `false`: the text cannot be a key, and a request with it could not even start. */
export function saveKey(text: string): boolean {
  const key = text.trim()
  if (!/^[\x21-\x7e]{8,200}$/.test(key)) return false
  localStorage.setItem(KEY_NAME, key)
  tinyfishKey.value = key
  return true
}

export function forgetKey() {
  localStorage.removeItem(KEY_NAME)
  tinyfishKey.value = ''
}

class Refused extends Error {
  constructor(readonly status: number) {
    super(`TinyFish answered ${status}`)
  }
}

const SAYS: Record<number, string> = {
  401: 'TinyFish did not accept the key. Check the key and save it again.',
  402: 'Your TinyFish account has no credit for this. Add money at agent.tinyfish.ai/wallet.',
  429: 'Too many requests for TinyFish. Wait a minute and try again.',
}
const SILENT = 'TinyFish gave no answer. Try again in a minute.'

/** An error of a TinyFish request, in words for the Student. */
export const inWords = (cause: unknown) =>
  cause instanceof Refused ? (SAYS[cause.status] ?? SILENT) : SILENT

interface Ask {
  body?: unknown
  method?: 'GET' | 'POST'
  signal?: AbortSignal
  keepalive?: boolean
}

async function call(key: string, address: string, ask: Ask = {}): Promise<Response> {
  const { body, method = body ? 'POST' : 'GET', signal, keepalive } = ask
  const response = await fetch(address, {
    method,
    headers: { 'X-API-Key': key, ...(!!body && { 'content-type': 'application/json' }) },
    body: body ? JSON.stringify(body) : undefined,
    signal,
    keepalive,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  })
  if (!response.ok) throw new Refused(response.status)
  return response
}

const soon = (seconds: number) => AbortSignal.timeout(seconds * 1000)

export async function search(question: string, home: string) {
  const query = new URLSearchParams({ query: question, language: 'en' })
  if (home === 'India') query.set('location', 'IN')
  const response = await call(tinyfishKey.value, `${SEARCH}?${query}`, { signal: soon(30) })
  return searchResults(await response.json())
}

export async function fetchPage(address: string) {
  const response = await call(tinyfishKey.value, FETCH, {
    body: { urls: [address], format: 'html' },
    signal: soon(90),
  })
  return fetched(await response.json())
}

// The Paid Step.

const Event = z.discriminatedUnion('type', [
  z.object({ type: z.literal('STARTED'), run_id: z.string().regex(/^[\w-]{1,100}$/) }),
  z.object({ type: z.literal('PROGRESS'), purpose: z.string() }),
  z.object({ type: z.literal('COMPLETE'), status: z.string(), result: z.unknown().optional() }),
])

async function* events(body: ReadableStream<Uint8Array<ArrayBuffer>>) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader()
  let open = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    const lines = (open + value).split('\n')
    open = lines.pop() ?? ''
    for (const line of lines) {
      if (!line.startsWith('data:')) continue
      let data: unknown
      try {
        data = JSON.parse(line.slice(5))
      } catch {
        continue
      }
      const event = Event.safeParse(data)
      if (event.success) yield event.data
    }
  }
}

const Run = z.object({
  status: z.string(),
  num_of_steps: z.number().int().min(0).nullish(),
  // A run that was stopped has no result.
  result: z.unknown().optional(),
})

export interface AgentEnd {
  /** One sentence about how the run ended. */
  text: string
  /** What the run cost. Empty when it did not start. */
  cost: string
  found: Found[]
}

/** Why a run did not start. It cost nothing. */
function notStarted(cause: unknown): string {
  if (cause instanceof Refused && cause.status === 403) {
    return 'TinyFish did not start the run, and it cost nothing. A limit on steps needs the TinyFish beta program. Join it at agent.tinyfish.ai/beta. If you joined it, check your credit.'
  }
  if (cause instanceof Refused) return `${inWords(cause)} The run did not start.`
  return 'TinyFish gave no answer. Look at agent.tinyfish.ai/runs before you start again.'
}

function costOf(steps: number | null | undefined): string {
  if (steps === null || steps === undefined) {
    return 'Patra could not read the cost. See it in your TinyFish wallet.'
  }
  const count = `${steps} ${steps === 1 ? 'step' : 'steps'}`
  return `The run used ${count}. At ${dollars(1)} a step, that is ${dollars(steps)}.`
}

/** Let the Agent look on one site. Call only after the Student accepted the highest price. */
export function startAgent(address: string, onStep: (purpose: string) => void) {
  const key = tinyfishKey.value
  const stream = new AbortController()
  let run = ''
  let stopped = false
  let cancelled = false

  async function cancel() {
    const address = `${AGENT}/runs/${run}/cancel`
    await call(key, address, { method: 'POST', keepalive: true, signal: soon(30) })
    cancelled = true
  }

  /** `false`: TinyFish did not take the stop. Without a run yet, it stops when it starts. */
  async function stop(): Promise<boolean> {
    stopped = true
    if (!run) return true
    try {
      await cancel()
    } catch {
      return false
    }
    stream.abort()
    return true
  }

  // A run that nobody watches still costs money.
  const leave = () => {
    if (run) cancel().catch(() => {})
  }

  async function watch(): Promise<AgentEnd> {
    let response: Response
    try {
      response = await call(key, `${AGENT}/automation/run-sse`, {
        body: agentRequest(address),
        signal: stream.signal,
      })
    } catch (cause) {
      return { text: notStarted(cause), cost: '', found: [] }
    }
    let ended: { status: string; result?: unknown } | null = null
    try {
      for await (const event of events(response.body as NonNullable<Response['body']>)) {
        if (event.type === 'STARTED') {
          run = event.run_id
          if (stopped) await stop()
        } else if (event.type === 'PROGRESS') onStep(event.purpose)
        else {
          ended = event
          break
        }
      }
    } catch {
      // The Student stopped the run, or the connection broke.
    }
    if (!run) {
      const text = 'TinyFish gave no answer. Look at agent.tinyfish.ai/runs before you start again.'
      return { text, cost: '', found: [] }
    }
    if (!ended && !cancelled) await cancel().catch(() => {})
    const detail = await call(key, `${AGENT}/runs/${run}`, { signal: soon(30) })
      .then(async answer => Run.parse(await answer.json()))
      .catch(() => null)
    const status = detail?.status ?? ended?.status
    const cost = costOf(detail?.num_of_steps)
    const done = (text: string, found: Found[] = []) => ({ text, cost, found })

    if (status === 'COMPLETED') {
      const found = agentFound(detail?.result ?? ended?.result)
      if (!found) return done('The agent sent an answer that Patra cannot read.')
      if (found.length === 0) return done('The agent found no internship on this site.')
      const count = `${found.length} ${found.length === 1 ? 'internship' : 'internships'}`
      return done(`The agent found ${count}. Check each line on the page.`, found)
    }
    if (status === 'CANCELLED') {
      return done(
        stopped ? 'You stopped the run.' : 'The connection broke, so Patra stopped the run.',
      )
    }
    if (status === 'FAILED') return done('The agent could not finish on this site.')
    return done('Patra cannot tell if the run ended. Stop it at agent.tinyfish.ai/runs.')
  }

  window.addEventListener('pagehide', leave)
  const end = watch().finally(() => window.removeEventListener('pagehide', leave))
  return { end, stop }
}
