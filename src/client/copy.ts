// The Locked Copy in the browser: get it, merge it, put it back. A failure here never changes
// or loses what this browser holds.
import { signal } from '@preact/signals'
import { merge, sameVault } from '../lib/merge.ts'
import type { Vault } from '../lib/vault.ts'
import { checkVault } from '../lib/vault-check.ts'
import { type Keys, keysOf, lock, newCode, readCode, unlock, writeCode } from '../lib/vault-code.ts'
import { COPY_KEY, erase, load, receive, whenChanged } from './vault.ts'

/** What the browser keeps about its copy. `savedAt` is null until the server has one. */
interface Stored {
  code: string
  savedAt: number | null
}

/** 'gone': the server had a copy and has it no more. */
export type Trouble = 'offline' | 'failed' | 'full' | 'large' | 'invalid' | 'unreadable' | 'gone'

const AFTER_CHANGE = 2000
const AFTER_FAILURE = 30_000

function read(): Stored | null {
  const text = localStorage.getItem(COPY_KEY)
  return text ? JSON.parse(text) : null
}

export const copy = signal({
  stored: read(),
  saving: false,
  trouble: null as Trouble | null,
})

const show = (part: Partial<typeof copy.value> = {}) => {
  copy.value = { ...copy.value, ...part, stored: read() }
}

function write(stored: Stored | null) {
  if (stored) localStorage.setItem(COPY_KEY, JSON.stringify(stored))
  else localStorage.removeItem(COPY_KEY)
  show()
}

/** One at a time, also over all tabs, so that a delete and a write never meet. */
const alone = <T>(run: () => Promise<T>): Promise<T> => navigator.locks.request(COPY_KEY, run)

class Stop extends Error {
  constructor(readonly trouble: Trouble) {
    super(trouble)
  }
}

// `fetch` throws a TypeError without a network, and a TimeoutError without an answer.
const troubleOf = (error: unknown): Trouble => {
  if (error instanceof Stop) return error.trouble
  const name = error instanceof Error ? error.name : ''
  return name === 'TypeError' || name === 'TimeoutError' ? 'offline' : 'failed'
}

/** The Vault Code never leaves the browser: a request holds only the lookup id. */
const call = (keys: Keys, method: string, headers = {}, body: BodyInit | null = null) =>
  fetch('/api/vault', {
    method,
    headers: { authorization: `Bearer ${keys.lookup}`, ...headers },
    body,
    cache: 'no-store',
    signal: AbortSignal.timeout(20_000),
  })

const storedKeys = (stored: Stored) => {
  const bytes = readCode(stored.code)
  if (!bytes) throw new Stop('unreadable')
  return keysOf(bytes)
}

/** The copy on the server, unlocked and checked. Null when there is none. */
async function fetchCopy(keys: Keys): Promise<{ vault: Vault; version: string } | null> {
  const response = await call(keys, 'GET')
  if (response.status === 404) return null
  if (!response.ok) throw new Stop('failed')
  const bytes = new Uint8Array(await response.arrayBuffer())
  let vault: Vault | null = null
  try {
    vault = checkVault(JSON.parse(await unlock(bytes, keys)))
  } catch {
    // Changed bytes, or not a Vault. Both are the same for the Student.
  }
  if (!vault) throw new Stop('unreadable')
  // A proxy may mark the version as weak. The server compares the strong one.
  return { vault, version: response.headers.get('etag')?.replace(/^W\//, '') ?? '' }
}

async function put(keys: Keys, vault: Vault, version: string | undefined) {
  // Only what passes the check goes up. Else no device could read the copy.
  const checked = checkVault(vault)
  if (!checked) throw new Stop('invalid')
  const condition: Record<string, string> = version
    ? { 'if-match': version }
    : { 'if-none-match': '*' }
  const bytes = await lock(JSON.stringify(checked), keys)
  const headers = { ...condition, 'content-type': 'application/octet-stream' }
  return (await call(keys, 'PUT', headers, bytes)).status
}

async function exchange(stored: Stored): Promise<Trouble | null> {
  const keys = await storedKeys(stored)
  const done = () => {
    write({ code: stored.code, savedAt: Date.now() })
    return null
  }
  // Another device can write between the get and the put. Then get, merge and put again.
  for (let turn = 0; turn <= 3; turn++) {
    const remote = await fetchCopy(keys)
    // Do not make it again: the Student may have deleted it on another device.
    if (!remote && stored.savedAt !== null) return 'gone'
    // Read after the answer came, so that a change of this moment is in it.
    const local = load()
    const merged = merge(local, remote?.vault ?? local)
    if (!sameVault(merged, local)) receive(merged)
    if (remote && sameVault(merged, remote.vault)) return done()
    const status = await put(keys, merged, remote?.version)
    if (status === 201 || status === 204) return done()
    if (status === 413) throw new Stop('large')
    if (status === 503) throw new Stop('full')
    if (status !== 412) throw new Stop('failed')
  }
  throw new Stop('failed')
}

let timer: ReturnType<typeof setTimeout> | undefined
function soon(wait: number) {
  clearTimeout(timer)
  timer = setTimeout(sync, wait)
}

const sync = () =>
  alone(async () => {
    const stored = read()
    if (!stored) return show({ saving: false, trouble: null })
    // The 'online' event starts the next try.
    if (!navigator.onLine) return show({ saving: false, trouble: 'offline' })
    show({ saving: true })
    try {
      show({ saving: false, trouble: await exchange(stored) })
    } catch (error) {
      const trouble = troubleOf(error)
      show({ saving: false, trouble })
      if (trouble === 'offline' || trouble === 'failed') soon(AFTER_FAILURE)
    }
  })

/** Why the copy is not saved, in words for the Student. */
export const TROUBLE: Record<Trouble, string> = {
  offline: 'No network. Your data is safe here. The tool tries again.',
  failed: 'The server did not save the copy. Your data is safe here. The tool tries again.',
  full: 'The server has no room for the copy now. Your data is safe here. Try again tomorrow.',
  large: 'Your data is over 512 KB, so the copy cannot hold it. Remove old notes.',
  invalid: 'A part of your data does not fit in a copy, so the copy is not saved.',
  unreadable: 'This browser cannot read the copy on the server. Nothing changed here.',
  gone: 'The copy is gone from the server. Another device deleted it, or nobody used it for 18 months.',
}

/** Make a Vault Code, and with it a copy of this browser. */
export async function makeCopy() {
  await alone(async () => {
    write({ code: newCode(), savedAt: null })
    show({ trouble: null })
  })
  await sync()
}

/** Take the copy of another device. What this browser holds is merged into it. */
export async function useCode(typed: string): Promise<'joined' | 'typo' | 'none' | Trouble> {
  const bytes = readCode(typed)
  if (!bytes) return 'typo'
  const result = await alone(async () => {
    try {
      const remote = await fetchCopy(await keysOf(bytes))
      if (!remote) return 'none'
      // The Profile of the copy wins: a new device has only the year that the start page asked.
      const here = load()
      const mine = remote.vault.profileChangedAt ? { ...here, profileChangedAt: 0 } : here
      receive(merge(mine, remote.vault))
      write({ code: writeCode(bytes), savedAt: Date.now() })
      return 'joined'
    } catch (error) {
      return troubleOf(error)
    }
  })
  if (result === 'joined') await sync()
  return result
}

/** Keep the data here, and forget the code. */
export const forget = () =>
  alone(async () => {
    write(null)
    show({ trouble: null })
  })

/**
 * Delete the copy on the server first, then all in this browser. False: the server did not
 * answer, so nothing was deleted and the code stays for another try.
 */
export const deleteAll = () =>
  alone(async () => {
    const stored = read()
    if (stored) {
      try {
        const response = await call(await storedKeys(stored), 'DELETE')
        if (response.status !== 204) return false
      } catch {
        return false
      }
    }
    clearTimeout(timer)
    erase()
    show({ saving: false, trouble: null })
    return true
  })

whenChanged(() => soon(AFTER_CHANGE))
window.addEventListener('online', () => sync())
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') sync()
})
// Another tab made, took or deleted a code.
window.addEventListener('storage', event => {
  if (event.key === COPY_KEY || event.key === null) show({ trouble: null })
})
sync()
