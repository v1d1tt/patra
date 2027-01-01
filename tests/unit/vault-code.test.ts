import { expect, test } from 'vitest'
import { keysOf, lock, newCode, readCode, unlock, writeCode } from '../../src/lib/vault-code.ts'

const bytes = (fill: (n: number) => number) => Uint8Array.from({ length: 16 }, (_, n) => fill(n))
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

test('a code is 26 letters in groups, and reading gives the same 16 bytes', () => {
  const code = newCode()
  expect(code).toMatch(/^([0-9A-HJKMNP-TV-Z]{5}-){4}[0-9A-HJKMNP-TV-Z]{6}$/)
  expect(writeCode(readCode(code) ?? bytes(() => 0))).toBe(code)
  expect(newCode()).not.toBe(code)
  expect(writeCode(bytes(() => 0))).toBe('00000-00000-00000-00000-000000')
  expect(writeCode(bytes(() => 255))).toBe('ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZW')
})

test('each of the 32 letters appears and reads back', () => {
  const seen = new Set<string>()
  for (let first = 0; first < 256; first++) {
    const value = bytes(n => (first + n * 37) % 256)
    const code = writeCode(value)
    for (const letter of code.replaceAll('-', '')) seen.add(letter)
    expect(readCode(code)).toEqual(value)
  }
  expect([...seen].sort().join('')).toBe(LETTERS)
})

test('reading forgives case, spaces, dashes, and O, I and L', () => {
  const value = readCode('01010-10101-01010-10101-010100')
  expect(value).not.toBeNull()
  for (const typed of [
    'o1o1o-1o1o1-o1o1o-1o1o1-o1o1oo',
    'OIOIO IOIOI OIOIO IOIOI OIOIOO',
    '0l0l0l0l0l0l0l0l0l0l0l0l00',
    '  01010 – 10101 — 01010  10101\n010100 ',
  ]) {
    expect(readCode(typed)).toEqual(value)
  }
})

test('a mistake that cannot be a code is refused', () => {
  const code = '00000-00000-00000-00000-000000'
  expect(readCode(code)).not.toBeNull()
  expect(readCode('')).toBeNull()
  expect(readCode(code.slice(0, -1))).toBeNull()
  expect(readCode(`${code}0`)).toBeNull()
  expect(readCode(code.replace('0', 'U'))).toBeNull()
  expect(readCode(code.replace('0', '!'))).toBeNull()
  // The last letter holds 2 bits that are always 0.
  expect(readCode(`${code.slice(0, -1)}1`)).toBeNull()
})

const code = readCode('7Q3KM-0AVXZ-9WH2R-DTN4B-5C1EYG') ?? bytes(() => 0)
const plain = JSON.stringify({ notes: 'Zebrafinch नमस्ते ₹', n: 1 })

test('what is locked opens with the same code only', async () => {
  const keys = await keysOf(code)
  const locked = await lock(plain, keys)
  expect(await unlock(locked, keys)).toBe(plain)
  expect(new TextDecoder().decode(locked)).not.toContain('Zebrafinch')
  expect(await unlock(locked, await keysOf(code))).toBe(plain)
  await expect(unlock(locked, await keysOf(bytes(n => n)))).rejects.toThrow()
})

test('one changed byte anywhere makes the copy unreadable', async () => {
  const keys = await keysOf(code)
  const locked = await lock(plain, keys)
  for (const at of [0, 11, 12, Math.floor(locked.length / 2), locked.length - 1]) {
    const changed = locked.slice()
    changed[at] = (changed[at] ?? 0) ^ 1
    await expect(unlock(changed, keys)).rejects.toThrow()
  }
  await expect(unlock(locked.slice(0, -1), keys)).rejects.toThrow()
})

test('each write has a new IV, so the same text gives other bytes', async () => {
  const keys = await keysOf(code)
  const [first, second] = [await lock(plain, keys), await lock(plain, keys)]
  expect(first.slice(0, 12)).not.toEqual(second.slice(0, 12))
  expect(first).not.toEqual(second)
})

test('the lookup id is 32 bytes, says nothing about the key, and the key stays inside', async () => {
  const keys = await keysOf(code)
  expect(keys.id).toHaveLength(32)
  expect(keys.lookup).toMatch(/^[A-Za-z0-9_-]{43}$/)
  expect(Buffer.from(keys.lookup, 'base64url')).toEqual(Buffer.from(keys.id))
  expect(keys.key.extractable).toBe(false)
  expect(keys.key.algorithm).toMatchObject({ name: 'AES-GCM', length: 256 })
  await expect(crypto.subtle.exportKey('raw', keys.key)).rejects.toThrow()
})

test('a copy that was moved to another lookup id does not open', async () => {
  const keys = await keysOf(code)
  const locked = await lock(plain, keys)
  const moved = { ...keys, id: keys.id.map(byte => byte ^ 1) }
  await expect(unlock(locked, moved)).rejects.toThrow()
})

// A change of the derivation would lock each Student out of their copy.
test('the derivation does not change', async () => {
  const keys = await keysOf(bytes(() => 0))
  const { hkdfSync } = await import('node:crypto')
  const expected = hkdfSync(
    'sha256',
    bytes(() => 0),
    new Uint8Array(),
    'patra lookup id',
    32,
  )
  expect(Buffer.from(keys.id)).toEqual(Buffer.from(expected))
})
