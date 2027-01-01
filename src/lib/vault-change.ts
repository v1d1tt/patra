// The changes of a Vault that the browser and the tools of an Assistant both make. Each one
// gives the part of the Vault that changes.
import { toolStep } from './next-step.ts'
import { type Application, type Letter, MOST, type Vault } from './vault.ts'

/**
 * The time of a change. It is after the time that it changes, also when the clock of this
 * device is behind the clock of the other one.
 */
export const after = (before = 0) => Math.max(Date.now(), before + 1)

export type NewApplication = Pick<Application, 'kind' | 'title' | 'company' | 'url'> &
  Partial<Application>

export const applicationAt = (vault: Vault, url: string) =>
  vault.applications.find(application => application.url === url)

/** Put an Application in the list: a new one, or one that was just removed. */
export function withApplication(vault: Vault, application: Application): Partial<Vault> {
  const { id } = application
  return {
    applications: [
      { ...application, changedAt: after(vault.removed[id]) },
      ...vault.applications.filter(other => other.id !== id),
    ],
  }
}

/**
 * Start to track an Opening, a Program or a company. Null when nothing changes: the same one
 * is never added twice. `today` is the day of the Student, for the first step.
 */
export function withTracked(
  vault: Vault,
  thing: NewApplication,
  today: string,
): Partial<Vault> | null {
  // A link that the check of a Vault refuses would make the Locked Copy unreadable.
  if (applicationAt(vault, thing.url) || !/^https?:\/\//i.test(thing.url)) return null
  if (thing.url.length > MOST.url) return null
  const closesOn = thing.closesOn ?? null
  return withApplication(vault, {
    from: null,
    state: 'saved',
    notes: '',
    followUps: 0,
    next: toolStep('saved', 0, closesOn, today),
    ...thing,
    // A longer text would make the Locked Copy unreadable.
    title: thing.title.slice(0, MOST.title),
    company: thing.company.slice(0, MOST.company),
    closesOn,
    id: thing.url,
    changedAt: 0,
  })
}

export function withApplicationChange(
  vault: Vault,
  id: string,
  part: Partial<Application>,
): Partial<Vault> {
  return {
    applications: vault.applications.map(application =>
      application.id === id
        ? { ...application, ...part, changedAt: after(application.changedAt) }
        : application,
    ),
  }
}

/** Save a Letter. A new one comes first in the list. */
export function withLetter(vault: Vault, letter: Letter): Partial<Vault> {
  const others = vault.letters.filter(({ id }) => id !== letter.id)
  return { letters: [{ ...letter, changedAt: after(letter.changedAt) }, ...others] }
}
