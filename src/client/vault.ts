import { signal } from '@preact/signals'
import type { Profile } from '../lib/profile.ts'
import {
  type Application,
  completeVault,
  emptyVault,
  type Letter,
  type Vault,
} from '../lib/vault.ts'

const KEY = 'patra.vault'

function load(): Vault {
  const text = localStorage.getItem(KEY)
  return text ? completeVault(JSON.parse(text)) : emptyVault()
}

/** The Vault of this browser. Read it with `vault.value`, change it with `change`. */
export const vault = signal<Vault>(load())

/** Change the Vault and keep it in this browser. */
export function change(part: Partial<Vault>) {
  vault.value = { ...vault.value, ...part }
  localStorage.setItem(KEY, JSON.stringify(vault.value))
}

// Another tab changed the Vault.
window.addEventListener('storage', event => {
  if (event.key === KEY || event.key === null) vault.value = load()
})

export function changeProfile(part: Partial<Profile>) {
  change({ profile: { ...vault.value.profile, ...part }, profileChangedAt: Date.now() })
}

export type NewApplication = Pick<Application, 'kind' | 'title' | 'company' | 'url'> &
  Partial<Application>

/** Start to track an Opening, a Program or a company. The same one is never added twice. */
export function track(thing: NewApplication) {
  if (tracked(thing.url)) return
  const application: Application = {
    from: null,
    state: 'saved',
    closesOn: null,
    next: null,
    notes: '',
    ...thing,
    id: crypto.randomUUID(),
    changedAt: Date.now(),
  }
  change({ applications: [application, ...vault.value.applications] })
}

export const tracked = (url: string) =>
  vault.value.applications.find(application => application.url === url)

export function changeApplication(id: string, part: Partial<Application>) {
  change({
    applications: vault.value.applications.map(application =>
      application.id === id ? { ...application, ...part, changedAt: Date.now() } : application,
    ),
  })
}

export function removeApplication(id: string) {
  change({
    applications: vault.value.applications.filter(application => application.id !== id),
    removed: { ...vault.value.removed, [id]: Date.now() },
  })
}

/** Save a Letter. A new one comes first in the list. */
export function saveLetter(letter: Letter) {
  const others = vault.value.letters.filter(({ id }) => id !== letter.id)
  change({ letters: [{ ...letter, changedAt: Date.now() }, ...others] })
}

export function removeLetter(id: string) {
  change({
    letters: vault.value.letters.filter(letter => letter.id !== id),
    removed: { ...vault.value.removed, [id]: Date.now() },
  })
}
