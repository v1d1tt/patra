import type { APIRoute } from 'astro'
import { db } from '../../server/db.ts'
import { refresh } from '../../server/refresh.ts'
import { sources } from '../../server/sources/all.ts'

export const prerender = false

/** Start a Refresh. The answer is one JSON line for each step, as it happens. */
export const POST: APIRoute = async () => {
  const database = await db()
  const text = new TextEncoder()
  const steps = new ReadableStream<Uint8Array>({
    async start(stream) {
      let listens = true
      await refresh(database, sources, step => {
        // The read goes on when the visitor leaves: the next visitor profits from it.
        if (!listens) return
        try {
          stream.enqueue(text.encode(`${JSON.stringify(step)}\n`))
        } catch {
          listens = false
        }
      })
      if (listens) stream.close()
    },
  })
  return new Response(steps, {
    headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' },
  })
}
