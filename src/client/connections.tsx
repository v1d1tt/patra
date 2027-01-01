// The page You, section 'Claude or ChatGPT': the address to add there, and the connections.
import { signal } from '@preact/signals'
import { useEffect, useRef, useState } from 'preact/hooks'
import { dayOf } from '../lib/next-step.ts'
import { keysOf, readCode } from '../lib/vault-code.ts'
import type { Connection } from '../server/connections.ts'
import { copy } from './copy.ts'
import { ago, dayName } from './words.ts'

/** The connections of this copy. Null while the browser does not know them. */
export const connections = signal<Connection[] | null>(null)

/** Ask the server about the connections of this copy. Null when there is no answer. */
async function call(method: 'GET' | 'DELETE', query = ''): Promise<Response | null> {
  const bytes = readCode(copy.value.stored?.code ?? '')
  if (!bytes) return null
  try {
    const response = await fetch(`/api/connections${query}`, {
      method,
      headers: { authorization: `Bearer ${(await keysOf(bytes)).lookup}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    })
    return response.ok ? response : null
  } catch {
    return null
  }
}

async function load() {
  const response = await call('GET')
  connections.value = response ? await response.json() : null
}

export function Connections() {
  // A copy that is not on the server has no connection.
  const saved = copy.value.stored?.savedAt != null
  const code = copy.value.stored?.code
  const [said, say] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const address = `${location.origin}/mcp`

  useEffect(() => {
    connections.value = null
    if (!saved) return
    load()
    // The Student comes back from the other app after connecting.
    const again = () => {
      if (document.visibilityState === 'visible') load()
    }
    document.addEventListener('visibilitychange', again)
    return () => document.removeEventListener('visibilitychange', again)
  }, [saved, code])

  const copyAddress = () =>
    navigator.clipboard.writeText(address).then(
      () => say('The address is copied.'),
      () => say('The browser did not copy the address. Select it and copy it.'),
    )

  const disconnect = async ({ id, name }: Connection) => {
    say('Disconnecting.')
    if (!(await call('DELETE', `?id=${id}`))) {
      return say(`The server did not answer, so ${name} is still connected. Try again.`)
    }
    connections.value = connections.value?.filter(one => one.id !== id) ?? null
    say(`${name} is disconnected.`)
    heading.current?.focus()
  }

  const list = saved ? connections.value : []
  return (
    <section class="stack">
      <h2 ref={heading} tabIndex={-1}>
        Claude or ChatGPT
      </h2>
      <p>
        Your own Claude or ChatGPT can find openings, track them and save draft letters with your
        data. Add this address there as a connector. <a href="/guide/assistant">See the steps</a>.
      </p>
      <p class="address">
        <code>{address}</code>
      </p>
      <button type="button" class="act" onClick={copyAddress}>
        Copy the address
      </button>
      {!list && <p>The browser does not know yet what is connected.</p>}
      {list?.length === 0 && <p>Nothing is connected.</p>}
      {!!list?.length && (
        <>
          <ul class="proofs">
            {list.map(one => (
              <li key={one.id}>
                <p>
                  <strong>{one.name}</strong> <span class="quiet">{one.host}</span>
                </p>
                <p class="quiet">
                  Connected on {dayName(dayOf(new Date(one.madeOn)))}. Last used {ago(one.usedAt)}.
                </p>
                <button
                  type="button"
                  class="act"
                  aria-label={`Disconnect ${one.name}`}
                  onClick={() => disconnect(one)}
                >
                  Disconnect
                </button>
              </li>
            ))}
          </ul>
          <p>
            While a connected app asks, the server opens your data for that one request, and keeps
            no open copy. 'Delete all' below also ends each connection.
          </p>
        </>
      )}
      <p role="status">{said}</p>
    </section>
  )
}
