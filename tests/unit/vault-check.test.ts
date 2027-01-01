import { expect, test } from 'vitest'
import { completeVault, emptyVault, type Letter, type Vault } from '../../src/lib/vault.ts'
import { checkVault } from '../../src/lib/vault-check.ts'
import { keysOf, lock, unlock } from '../../src/lib/vault-code.ts'

const url = 'https://example.com/a'
const application = {
  id: url,
  kind: 'internship',
  title: 'Intern',
  company: 'Example',
  url,
  from: null,
  state: 'saved',
  closesOn: '2027-02-01',
  next: { on: '2027-01-30', what: 'Apply', kind: 'apply' },
  followUps: 0,
  notes: '',
  changedAt: 5,
} as const
// The type makes sure that each field of a Letter is here.
const letter: Letter = {
  id: 'l1',
  kind: 'email',
  company: 'Example',
  site: 'https://example.com',
  opening: url,
  to: 'Asha Rao',
  hook: {
    kind: 'bug',
    fact: 'A bug in the form.',
    url: 'https://example.com/issue',
    on: '2027-01-01',
  },
  subject: 'Hello',
  text: 'Text',
  sentOn: '2027-01-01',
  changedAt: 1,
}
const full = (): Vault => ({
  ...emptyVault(),
  applications: [{ ...application }],
  letters: [{ ...letter }],
  removed: { 'https://example.com/b': 3 },
})
const withApplication = (more: object) => ({
  ...full(),
  applications: [{ ...application, ...more }],
})
const withProfile = (more: object) => ({ ...full(), profile: { ...full().profile, ...more } })

test('a Vault that the tool wrote passes as it is', () => {
  expect(checkVault(JSON.parse(JSON.stringify(full())))).toEqual(full())
})

test('unknown keys are dropped at each level', () => {
  const noisy = JSON.parse(JSON.stringify(full()))
  noisy.extra = 1
  noisy.profile.admin = true
  noisy.applications[0].html = '<b>'
  noisy.applications[0].next.extra = 1
  noisy.letters[0].extra = 1
  expect(checkVault(noisy)).toEqual(full())
})

test('a link is http or https only', () => {
  for (const bad of [
    'javascript:alert(1)',
    'data:text/html,<script>',
    'file:///etc/passwd',
    'example.com',
    '',
  ]) {
    expect(checkVault(withApplication({ url: bad }))).toBeNull()
    expect(checkVault(withProfile({ proofs: [{ what: 'x', url: bad }] }))).toBeNull()
  }
  expect(checkVault(withApplication({ url: 'http://example.com/a' }))).not.toBeNull()
})

test('the id of an application is its url', () => {
  expect(checkVault(withApplication({ id: 'other' }))?.applications[0]?.id).toBe(url)
})

test('lengths and counts have limits', () => {
  const long = (n: number) => 'x'.repeat(n)
  expect(checkVault(withApplication({ notes: long(10_000) }))).not.toBeNull()
  expect(checkVault(withApplication({ notes: long(10_001) }))).toBeNull()
  expect(checkVault(withApplication({ title: long(501) }))).toBeNull()
  expect(checkVault(withProfile({ about: long(5001) }))).toBeNull()
  const proof = { what: 'x', url }
  expect(checkVault(withProfile({ proofs: Array(10).fill(proof) }))).not.toBeNull()
  expect(checkVault(withProfile({ proofs: Array(11).fill(proof) }))).toBeNull()
  expect(checkVault({ ...full(), applications: Array(2001).fill(application) })).toBeNull()
  const removed = Object.fromEntries(Array.from({ length: 10_001 }, (_, n) => [`${n}`, 1]))
  expect(checkVault({ ...full(), removed })).toBeNull()
})

test('a day that no calendar has is refused', () => {
  expect(checkVault(withApplication({ closesOn: '2027-02-30' }))).toBeNull()
  expect(checkVault(withApplication({ next: { on: 'soon', what: 'x' } }))).toBeNull()
  expect(checkVault(withProfile({ breakFrom: '2027-13' }))).toBeNull()
  expect(checkVault(withApplication({ changedAt: -1 }))).toBeNull()
  expect(checkVault(withApplication({ state: 'hired' }))).toBeNull()
})

test('what is not a Vault is refused', () => {
  for (const bad of [null, 1, 'text', [], {}, { applications: [] }, { profile: {} }]) {
    expect(checkVault(bad)).toBeNull()
  }
})

test('a record from an older browser gets its url as id and a count of follow-ups', () => {
  const { followUps, ...old } = application
  const vault = completeVault({ applications: [{ ...old, id: 'random-uuid' } as never] })
  expect(vault.applications[0]).toMatchObject({ id: url, followUps: 0 })
  expect(checkVault(vault)).not.toBeNull()
})

test('a Letter keeps each field through a Locked Copy and a Vault file', async () => {
  const empty = { ...letter, id: 'l2', site: null, opening: null, hook: null, sentOn: null }
  const vault = { ...full(), letters: [letter, empty] }
  const keys = await keysOf(crypto.getRandomValues(new Uint8Array(16)))
  const copy = await unlock(await lock(JSON.stringify(vault), keys), keys)
  expect(checkVault(JSON.parse(copy))?.letters).toEqual([letter, empty])
  expect(checkVault(JSON.parse(JSON.stringify(vault, null, 2)))?.letters).toEqual([letter, empty])
})

test('a Letter with a link that is not http or https, or a text over its limit, is refused', () => {
  const bad = [
    { site: 'javascript:alert(1)' },
    { opening: 'data:text/html,x' },
    { hook: { ...letter.hook, url: 'ftp://example.com' } },
    { text: 'x'.repeat(50_001) },
    { subject: 'x'.repeat(1001) },
    { to: 'x'.repeat(321) },
    { hook: { ...letter.hook, fact: 'x'.repeat(1001) } },
  ]
  for (const more of bad) {
    expect(checkVault({ ...full(), letters: [{ ...letter, ...more }] })).toBeNull()
  }
})
