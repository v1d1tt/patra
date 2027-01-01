import { signal } from '@preact/signals'
import { dayOf, toolStep } from '../lib/next-step.ts'
import type { Profile } from '../lib/profile.ts'
import {
  type Application,
  completeVault,
  emptyVault,
  type Letter,
  MOST,
  type Vault,
} from '../lib/vault.ts'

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

/** Keep a Vault in this browser. For what comes from the Locked Copy, which is no new change. */
export function receive(next: Vault) {
  vault.value = next
  localStorage.setItem(KEY, JSON.stringify(next))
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

/**
 * The time of a change. It is after the time that it changes, also when the clock of this
 * device is behind the clock of the other one.
 */
const after = (before = 0) => Math.max(Date.now(), before + 1)

export function changeProfile(part: Partial<Profile>) {
  change({
    profile: { ...vault.value.profile, ...part },
    profileChangedAt: after(vault.value.profileChangedAt),
  })
}

export type NewApplication = Pick<Application, 'kind' | 'title' | 'company' | 'url'> &
  Partial<Application>

/** Start to track an Opening, a Program or a company. The same one is never added twice. */
export function track(thing: NewApplication) {
  // A link that the check of a Vault refuses would make the Locked Copy unreadable.
  if (tracked(thing.url) || !/^https?:\/\//i.test(thing.url) || thing.url.length > MOST.url) return
  const closesOn = thing.closesOn ?? null
  restore({
    from: null,
    state: 'saved',
    notes: '',
    followUps: 0,
    next: toolStep('saved', 0, closesOn, dayOf(new Date())),
    ...thing,
    // A longer text would make the Locked Copy unreadable.
    title: thing.title.slice(0, MOST.title),
    company: thing.company.slice(0, MOST.company),
    closesOn,
    id: thing.url,
    changedAt: 0,
  })
}

/** Put an Application in the list: a new one, or one that was just removed. */
export function restore(application: Application) {
  const { id } = application
  change({
    applications: [
      { ...application, changedAt: after(vault.value.removed[id]) },
      ...vault.value.applications.filter(other => other.id !== id),
    ],
  })
}

export const tracked = (url: string) =>
  vault.value.applications.find(application => application.url === url)

export function changeApplication(id: string, part: Partial<Application>) {
  change({
    applications: vault.value.applications.map(application =>
      application.id === id
        ? { ...application, ...part, changedAt: after(application.changedAt) }
        : application,
    ),
  })
}

export function removeApplication(id: string) {
  change({
    applications: vault.value.applications.filter(application => application.id !== id),
    removed: { ...vault.value.removed, [id]: after(tracked(id)?.changedAt) },
  })
}

/** Save a Letter. A new one comes first in the list. */
export function saveLetter(letter: Letter) {
  const others = vault.value.letters.filter(({ id }) => id !== letter.id)
  change({ letters: [{ ...letter, changedAt: after(letter.changedAt) }, ...others] })
}

export function removeLetter(id: string) {
  const before = vault.value.letters.find(letter => letter.id === id)
  change({
    letters: vault.value.letters.filter(letter => letter.id !== id),
    removed: { ...vault.value.removed, [id]: after(before?.changedAt) },
  })
}
