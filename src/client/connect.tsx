// The page Connect: the authorization endpoint of OAuth (docs/adr/0004). The browser makes the
// code, locks the Vault Code with it, and gives the server only the lookup id of the code and
// the locked bytes. The Vault Code and the code stay here.
import { useEffect, useState } from 'preact/hooks'
import { answerAddress, type ConnectRequest, readConnectRequest } from '../lib/connect-request.ts'
import { base64url, keysOf, lock, readCode } from '../lib/vault-code.ts'
import type { Client, Refusal } from '../server/clients.ts'
import { copy, makeCopy, TROUBLE } from './copy.ts'
import { JoinForm } from './join-form.tsx'
import './connect.css'

const NOTHING = 'Nothing is connected.'

async function askWho(asked: ConnectRequest): Promise<Client | Refusal> {
  const query = new URLSearchParams({
    client_id: asked.clientId,
    redirect_uri: asked.redirectUri,
  })
  try {
    const response = await fetch(`/api/connect?${query}`, { signal: AbortSignal.timeout(20_000) })
    return await response.json()
  } catch {
    return { why: 'Patra could not check the request. Try again.' }
  }
}

export default function Connect() {
  const [asked] = useState(() => readConnectRequest(location.search, location.origin))
  const [client, setClient] = useState<Client | Refusal | null>(null)
  useEffect(() => {
    if (asked) askWho(asked).then(setClient)
  }, [asked])

  if (!asked) {
    return (
      <p>
        This request to connect is not complete, or it is for another site. {NOTHING} Start again in
        your app.
      </p>
    )
  }
  if (!client) return <p role="status">Checking the request.</p>
  if ('why' in client) {
    return (
      <p>
        {client.why} {NOTHING}
      </p>
    )
  }
  return <Question asked={asked} client={client} />
}

/** Why the question waits for the copy on the server. Null when the copy is there. */
function waits(): string | null {
  const { stored, saving, trouble } = copy.value
  if (trouble === 'gone' || trouble === 'unreadable') {
    return `${TROUBLE[trouble]} Open the page You to fix it, then try again.`
  }
  if (stored?.savedAt != null) return null
  if (saving) return 'Saving the copy.'
  return trouble ? TROUBLE[trouble] : 'The copy is not on the server yet.'
}

function Question({ asked, client }: { asked: ConnectRequest; client: Client }) {
  const { stored } = copy.value
  const { name } = client
  const [said, say] = useState('')
  const [busy, setBusy] = useState(false)
  const [madeHere, setMadeHere] = useState(false)
  const wait = stored ? waits() : null

  const goBack = (answer: Parameters<typeof answerAddress>[1]) =>
    location.assign(answerAddress(asked, answer, location.origin))

  const make = async () => {
    setMadeHere(true)
    say('Making your Vault Code.')
    await makeCopy()
    say('')
  }

  const connect = async () => {
    const vaultCode = copy.value.stored?.code ?? ''
    const bytes = readCode(vaultCode)
    if (!bytes) return say(`${TROUBLE.unreadable} ${NOTHING}`)
    setBusy(true)
    say('Connecting.')
    try {
      const code = crypto.getRandomValues(new Uint8Array(32))
      const secret = await keysOf(code)
      const response = await fetch('/api/connect', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${(await keysOf(bytes)).lookup}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          id: secret.lookup,
          locked: base64url(await lock(vaultCode, secret)),
          client_id: asked.clientId,
          redirect_uri: asked.redirectUri,
          code_challenge: asked.challenge,
          resource: asked.resource,
        }),
        signal: AbortSignal.timeout(20_000),
      })
      if (response.status === 201) {
        say(`Going back to ${name}.`)
        return goBack({ code: base64url(code) })
      }
      const { why } = await response.json()
      say(`${why} ${NOTHING}`)
    } catch {
      say(`The server did not answer. ${NOTHING} Try again.`)
    }
    setBusy(false)
  }

  return (
    <div class="connect stack">
      <p class="say">{name} wants to use your Patra data.</p>
      <p>It can:</p>
      <ul>
        <li>read your Profile, your list and your Letters</li>
        <li>add entries to your list, and change them</li>
        <li>save a Letter as a new draft</li>
      </ul>
      <p>It cannot:</p>
      <ul>
        <li>delete anything</li>
        <li>send anything</li>
        <li>see your Vault Code or your TinyFish key</li>
      </ul>
      <p>
        While it asks, the Patra server opens your data for that one request, and keeps no open
        copy.
      </p>
      <p>
        The answer goes to <strong>{client.local ? 'an app on this computer' : client.host}</strong>
        . Connect only when you started this in {name} a moment ago.
      </p>

      {!stored && (
        <>
          <h2>First, a Vault Code</h2>
          <p>
            {name} reads a Locked Copy of your data on the Patra server. A Vault Code opens it. If
            you have no code, make one now. This makes a Locked Copy of the data in this browser.
          </p>
          <button type="button" class="button" onClick={make}>
            Make a Vault Code
          </button>
          <JoinForm onSaid={say} />
        </>
      )}
      {stored && madeHere && (
        <p>
          You have a Vault Code now. See it on{' '}
          <a href="/you" target="_blank" rel="noopener">
            the page You
          </a>{' '}
          and write it down. Nobody can make it again.
        </p>
      )}
      {wait && <p role="status">{wait}</p>}

      <p class="acts">
        {stored && !wait && (
          <button type="button" class="button" disabled={busy} onClick={connect}>
            Connect
          </button>
        )}
        <button type="button" class="act" onClick={() => goBack({ error: 'access_denied' })}>
          Cancel
        </button>
      </p>
      <p role="status">{said}</p>
    </div>
  )
}
