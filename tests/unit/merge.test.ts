import { expect, test } from 'vitest'
import { merge, sameVault } from '../../src/lib/merge.ts'
import { type Application, emptyVault, type Vault } from '../../src/lib/vault.ts'

/** A small random number generator with a seed, so that a failure can be run again. */
function random(seed: number) {
  let state = seed
  return (below: number) => {
    state = (state * 48271) % 2147483647
    return state % below
  }
}

const application = (url: string, changedAt: number, notes: string): Application => ({
  id: url,
  kind: 'internship',
  title: 'Intern',
  company: 'Example',
  url,
  from: null,
  state: 'saved',
  closesOn: null,
  next: null,
  followUps: 0,
  notes,
  changedAt,
})
const letter = (id: string, changedAt: number, text: string) => ({
  id,
  company: 'Example',
  kind: 'email' as const,
  site: null,
  opening: null,
  to: '',
  hook: null,
  subject: '',
  text,
  sentOn: null,
  changedAt,
})

/** Few ids and few times, so that two Vaults often meet on the same record and the same time. */
function someVault(pick: (below: number) => number): Vault {
  const vault = emptyVault()
  vault.profileChangedAt = pick(4)
  vault.profile = { ...vault.profile, name: `name ${pick(3)}` }
  for (let n = 0; n < 6; n++) {
    if (pick(2)) {
      vault.applications.push(application(`https://example.com/${n}`, pick(5), `${pick(3)}`))
    }
    if (pick(3) === 0) vault.letters.push(letter(`letter-${n}`, pick(5), `${pick(3)}`))
    if (pick(3) === 0) vault.removed[`https://example.com/${n}`] = pick(5)
    if (pick(5) === 0) vault.removed[`letter-${n}`] = pick(5)
  }
  return vault
}

const RUNS = 2000
const triples = Array.from({ length: RUNS }, (_, seed) => {
  const pick = random(seed + 1)
  return [someVault(pick), someVault(pick), someVault(pick)] as const
})

test('the order of merging does not matter', () => {
  for (const [a, b, c] of triples) {
    expect(merge(a, b)).toEqual(merge(b, a))
    expect(merge(merge(a, b), c)).toEqual(merge(a, merge(b, c)))
    expect(merge(merge(c, a), b)).toEqual(merge(merge(a, b), c))
  }
})

test('merging twice changes nothing', () => {
  for (const [a, b] of triples) {
    const once = merge(a, b)
    expect(merge(once, b)).toEqual(once)
    expect(merge(once, a)).toEqual(once)
    expect(merge(once, once)).toEqual(once)
  }
})

test('nothing that only one side has is lost, and what was removed stays removed', () => {
  for (const [a, b] of triples) {
    const both = merge(a, b)
    for (const list of ['applications', 'letters'] as const) {
      const ids = both[list].map(record => record.id)
      expect(new Set(ids).size).toBe(ids.length)
      for (const record of [...a[list], ...b[list]]) {
        const removedAt = Math.max(a.removed[record.id] ?? -1, b.removed[record.id] ?? -1)
        const versions = [...a[list], ...b[list]].filter(other => other.id === record.id)
        const newest = Math.max(...versions.map(other => other.changedAt))
        const kept = both[list].find(other => other.id === record.id)
        if (newest > removedAt) {
          expect(kept?.changedAt).toBe(newest)
          expect(versions).toContainEqual(kept)
        } else expect(kept).toBeUndefined()
      }
    }
    for (const [id, at] of [...Object.entries(a.removed), ...Object.entries(b.removed)]) {
      expect(both.removed[id]).toBeGreaterThanOrEqual(at)
    }
    expect(both.profileChangedAt).toBe(Math.max(a.profileChangedAt, b.profileChangedAt))
    expect([a.profile, b.profile]).toContainEqual(both.profile)
  }
})

test('the newer change wins, and a change after a removal brings the record back', () => {
  const url = 'https://example.com/a'
  const old = { ...emptyVault(), applications: [application(url, 1, 'old')] }
  const fresh = { ...emptyVault(), applications: [application(url, 2, 'new')] }
  expect(merge(old, fresh).applications[0]?.notes).toBe('new')
  const removed = { ...emptyVault(), removed: { [url]: 2 } }
  expect(merge(fresh, removed).applications).toEqual([])
  const again = { ...emptyVault(), applications: [application(url, 3, 'again')] }
  expect(merge(merge(fresh, removed), again).applications[0]?.notes).toBe('again')
})

test('the same Vault with keys in another order is the same', () => {
  const vault = { ...emptyVault(), applications: [application('https://example.com/a', 1, 'x')] }
  const turned = JSON.parse(
    JSON.stringify(vault, (_, value) =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).reverse())
        : value,
    ),
  )
  expect(sameVault(vault, turned)).toBe(true)
  expect(sameVault(vault, emptyVault())).toBe(false)
})
