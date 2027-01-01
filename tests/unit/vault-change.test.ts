import { expect, test } from 'vitest'
import { emptyVault, MOST, type Vault } from '../../src/lib/vault.ts'
import { after, withLetter, withTracked } from '../../src/lib/vault-change.ts'
import { checkVault } from '../../src/lib/vault-check.ts'

const thing = {
  kind: 'internship',
  title: 'Invented Intern',
  company: 'Quillbase',
  url: 'https://quillbase.example/jobs/1',
} as const

const add = (vault: Vault, part = {}) => ({
  ...vault,
  ...withTracked(vault, { ...thing, ...part }, '2027-01-02'),
})

test('a change is after what it changes, also with a slow clock', () => {
  const ahead = Date.now() + 60_000
  expect(after(ahead)).toBe(ahead + 1)
  expect(after()).toBeGreaterThan(0)
})

test('a link is tracked once, and the second time keeps the notes of the first', () => {
  const vault = add(emptyVault())
  const [first] = vault.applications
  const noted = { ...vault, applications: [{ ...first, notes: 'Mine.' }] } as Vault
  expect(withTracked(noted, { ...thing, title: 'Other' }, '2027-01-02')).toBeNull()
})

test('only a web link that fits is tracked, and long words are cut so that the copy reads', () => {
  for (const url of ['javascript:alert(1)', `https://e.example/${'a'.repeat(MOST.url)}`]) {
    expect(withTracked(emptyVault(), { ...thing, url }, '2027-01-02'), url.slice(0, 30)).toBeNull()
  }
  const long = add(emptyVault(), { title: 'x'.repeat(5000), company: 'y'.repeat(5000) })
  expect(checkVault(long)).not.toBeNull()
})

test('a removed entry that is tracked again is newer than its removal', () => {
  const removedAt = Date.now() + 60_000
  const vault = add({ ...emptyVault(), removed: { [thing.url]: removedAt } })
  expect(vault.applications[0]?.changedAt).toBe(removedAt + 1)
})

test('a Letter that is saved again replaces itself and comes first', () => {
  const letter = (id: string, text: string) => ({
    ...{ id, kind: 'email', company: 'Quillbase', site: null, opening: null, hook: null },
    ...{ to: '', subject: '', text, sentOn: null, changedAt: 0 },
  })
  const vault = {
    ...emptyVault(),
    letters: [letter('a', 'one'), letter('b', 'two')],
  } as Vault
  const { letters } = withLetter(vault, letter('b', 'three') as Vault['letters'][number])
  expect(letters?.map(({ id, text }) => [id, text])).toEqual([
    ['b', 'three'],
    ['a', 'one'],
  ])
})
