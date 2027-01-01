import { signal } from '@preact/signals'
import type { SharedList } from '../lib/opening.ts'
import type { Step } from '../server/refresh.ts'

/** The list on this page. */
export const list = signal<{ is: 'loading' | 'failed' } | { is: 'ready'; now: SharedList }>({
  is: 'loading',
})

/** The Refresh that this page asked for. */
export const look = signal<
  { is: 'idle' | 'failed' } | { is: 'looking' | 'done'; steps: Record<string, Step> }
>({ is: 'idle' })

const AGAIN_AFTER = 2500

export async function loadList(after?: number) {
  try {
    // The number makes a new address, so the answer is not one from before the Refresh.
    const response = await fetch(after ? `/api/openings?after=${after}` : '/api/openings')
    if (!response.ok) throw new Error(`${response.status}`)
    const now: SharedList = await response.json()
    list.value = { is: 'ready', now }
    // Another visitor asked for a read. Get the new list when it ends.
    if (now.sources.some(({ reading }) => reading) && look.value.is !== 'looking') {
      setTimeout(() => loadList(Date.now()), AGAIN_AFTER)
    }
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
  look.value = { is: 'looking', steps: seen }
  try {
    const response = await fetch('/api/refresh', { method: 'POST' })
    if (!response.ok || !response.body) throw new Error(`${response.status}`)
    for await (const step of steps(response.body)) {
      seen = { ...seen, [step.source]: step }
      look.value = { is: 'looking', steps: seen }
    }
    look.value = { is: 'done', steps: seen }
    await loadList(Date.now())
  } catch {
    look.value = { is: 'failed' }
  }
}
