import { signal } from '@preact/signals'
import { dayOf } from '../lib/next-step.ts'
import type { Profile } from '../lib/profile.ts'
import {
  type Application,
  completeVault,
  emptyVault,
  type Letter,
  type Vault,
} from '../lib/vault.ts'
import {
  after,
  applicationAt,
  type NewApplication,
  withApplication,
  withApplicationChange,
  withLetter,
  withTracked,
} from '../lib/vault-change.ts'

export type { NewApplication }

const KEY = 'patra.vault'
/** The Vault Code of a Student who made a Locked Copy. */
export const COPY_KEY = 'patra.copy'

export function load(): Vault {
  const text = localStorage.getItem(KEY)
  return text ? completeVault(JSON.parse(text)) : emptyVault()
}

/** The Vault of this browser. Read it with `vault.value`, change it with `change`. */
export const vault = signal<Vault>(load())

let changed = () => {}
/** The Locked Copy listens here for each change of the Student. */
export function whenChanged(listener: () => void) {
  changed = listener
}

const FULL =
  'This browser has no room, so the last change is not saved. Copy your text before you close the page, and remove old Letters or notes.'
let kept = true
/** A text that says that something is saved, or nothing when the browser could not save it. */
export const ifKept = (said: string) => (kept ? said : '')

/** The first time that the browser cannot save, each page says it above all else. */
function warn() {
  if (document.querySelector('.not-kept')) return
  const note = document.createElement('p')
  note.className = 'not-kept'
  note.role = 'alert'
  document.querySelector('main')?.prepend(note)
  note.textContent = FULL
}

/** Keep a Vault in this browser. For what comes from the Locked Copy, which is no new change. */
export function receive(next: Vault) {
  vault.value = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
    kept = true
    document.querySelector('.not-kept')?.remove()
  } catch {
    kept = false
    warn()
  }
}

/** Change the Vault and keep it in this browser. */
export function change(part: Partial<Vault>) {
  receive({ ...vault.value, ...part })
  changed()
}

/** Delete all that the tool keeps in this browser. */
export function erase() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith('patra.')) localStorage.removeItem(key)
  }
  vault.value = emptyVault()
}

// The copy loads only for a Student who made one.
const startCopy = () => {
  if (localStorage.getItem(COPY_KEY)) import('./copy.ts')
}
startCopy()

// Another tab changed the Vault.
window.addEventListener('storage', event => {
  if (event.key === KEY || event.key === null) vault.value = load()
  if (event.key === COPY_KEY) startCopy()
})

export function changeProfile(part: Partial<Profile>) {
  change({
    profile: { ...vault.value.profile, ...part },
    profileChangedAt: after(vault.value.profileChangedAt),
  })
}

/** Start to track an Opening, a Program or a company. The same one is never added twice. */
export function track(thing: NewApplication) {
  const part = withTracked(vault.value, thing, dayOf(new Date()))
  if (part) change(part)
}

/** Put an Application in the list: a new one, or one that was just removed. */
export const restore = (application: Application) =>
  change(withApplication(vault.value, application))

export const tracked = (url: string) => applicationAt(vault.value, url)

export const changeApplication = (id: string, part: Partial<Application>) =>
  change(withApplicationChange(vault.value, id, part))

export function removeApplication(id: string) {
  change({
    applications: vault.value.applications.filter(application => application.id !== id),
    removed: { ...vault.value.removed, [id]: after(tracked(id)?.changedAt) },
  })
}

/** Save a Letter. A new one comes first in the list. */
export const saveLetter = (letter: Letter) => change(withLetter(vault.value, letter))

export function removeLetter(id: string) {
  const before = vault.value.letters.find(letter => letter.id === id)
  change({
    letters: vault.value.letters.filter(letter => letter.id !== id),
    removed: { ...vault.value.removed, [id]: after(before?.changedAt) },
  })
}
