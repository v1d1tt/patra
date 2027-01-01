import { signal } from '@preact/signals'
import type { SharedList } from '../lib/opening.ts'
import type { Step } from '../server/refresh.ts'

/** The list on this page. */
export const list = signal<{ is: 'loading' | 'failed' } | { is: 'ready'; now: SharedList }>({
  is: 'loading',
})

/** The Refresh that this page asked for. `had`: the Openings that the page had before it. */
export const look = signal<
  | { is: 'idle' | 'failed' }
  | { is: 'looking'; steps: Record<string, Step> }
  | { is: 'done'; steps: Record<string, Step>; had: ReadonlySet<string> }
>({ is: 'idle' })

const AGAIN_AFTER = 2500

/** Another visitor asked for a read. Get the new list when it ends. */
function waitForOthers() {
  const now = list.value.is === 'ready' ? list.value.now : null
  if (now?.sources.some(({ reading }) => reading)) {
    setTimeout(() => loadList(Date.now()), AGAIN_AFTER)
  }
}

export async function loadList(after?: number) {
  try {
    // The number makes a new address, so the answer is not one from before the Refresh.
    const response = await fetch(after ? `/api/openings?after=${after}` : '/api/openings', {
      signal: AbortSignal.timeout(20_000),
    })
    if (!response.ok) throw new Error(`${response.status}`)
    const now: SharedList = await response.json()
    list.value = { is: 'ready', now }
    // While this page reads, lookAgain does that at its end.
    if (look.value.is !== 'looking') waitForOthers()
  } catch {
    if (list.value.is !== 'ready') list.value = { is: 'failed' }
  }
}

async function* steps(body: ReadableStream<Uint8Array<ArrayBuffer>>): AsyncGenerator<Step> {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader()
  let open = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    const lines = (open + value).split('\n')
    open = lines.pop() ?? ''
    for (const line of lines) yield JSON.parse(line)
  }
}

/** Ask the server to read the Sources again, and show each step. */
export async function lookAgain() {
  if (look.value.is === 'looking') return
  let seen: Record<string, Step> = {}
  const before = list.value.is === 'ready' ? list.value.now.openings : []
  const had = new Set(before.map(({ id }) => id))
  look.value = { is: 'looking', steps: seen }
  try {
    const response = await fetch('/api/refresh', {
      method: 'POST',
      // The server ends a read after 120 seconds.
      signal: AbortSignal.timeout(130_000),
    })
    if (!response.ok || !response.body) throw new Error(`${response.status}`)
    for await (const step of steps(response.body)) {
      seen = { ...seen, [step.source]: step }
      look.value = { is: 'looking', steps: seen }
    }
    await loadList(Date.now())
    look.value = { is: 'done', steps: seen, had }
    waitForOthers()
  } catch {
    look.value = { is: 'failed' }
    // The server can go on without this page, and it keeps each Source that it read.
    await loadList(Date.now())
  }
}
