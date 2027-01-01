// The Vault Code, and the lock of a Locked Copy. The browser runs this, and it sends the server
// only the lookup id and bytes that the server cannot open. The server runs it only for a
// connected Assistant, whose token opens the Vault Code for one request (docs/adr/0004).

/** Crockford base32: no I, L, O or U, so that a person does not mix up letters. */
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const CODE_BYTES = 16
const CODE_LETTERS = 26
const IV_BYTES = 12

type Bytes = Uint8Array<ArrayBuffer>

/** 16 bytes as 26 letters in groups, for example 7Q3KM-0AVXZ-9WH2R-DTN4B-5C1EYG. */
export function writeCode(bytes: Uint8Array): string {
  let held = 0
  let bits = 0
  let letters = ''
  for (const byte of bytes) {
    held = ((held << 8) | byte) & 0xfff
    bits += 8
    while (bits >= 5) {
      bits -= 5
      letters += LETTERS[(held >> bits) & 31]
    }
  }
  if (bits) letters += LETTERS[(held << (5 - bits)) & 31]
  return letters.replace(/^(.{5})(.{5})(.{5})(.{5})/, '$1-$2-$3-$4-')
}

/** The bytes of a code that a person typed, or null when it cannot be a code. */
export function readCode(text: string): Bytes | null {
  const letters = text
    .toUpperCase()
    .replace(/[\s\p{Dash}]/gu, '')
    .replaceAll('O', '0')
    .replace(/[IL]/g, '1')
  if (letters.length !== CODE_LETTERS) return null
  const bytes = new Uint8Array(CODE_BYTES)
  let held = 0
  let bits = 0
  let at = 0
  for (const letter of letters) {
    const value = LETTERS.indexOf(letter)
    if (value < 0) return null
    held = ((held << 5) | value) & 0xfff
    bits += 5
    if (bits >= 8) {
      bits -= 8
      bytes[at++] = held >> bits
    }
  }
  // 26 letters hold 2 bits more than 16 bytes. They are 0 in each real code.
  return held & ((1 << bits) - 1) ? null : bytes
}

export const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')

export const newCode = () => writeCode(crypto.getRandomValues(new Uint8Array(CODE_BYTES)))

export interface Keys {
  /** The name of the copy on the server. */
  id: Bytes
  /** The id as base64url, for the request. */
  lookup: string
  /** It cannot be read out of the browser. */
  key: CryptoKey
}

/**
 * The two things that a code gives. One says nothing about the other. The code is a Vault Code,
 * or the 32 bytes of a token of an Assistant.
 */
export async function keysOf(code: Bytes): Promise<Keys> {
  const base = await crypto.subtle.importKey('raw', code, 'HKDF', false, [
    'deriveBits',
    'deriveKey',
  ])
  const hkdf = (info: string) => ({
    name: 'HKDF',
    hash: 'SHA-256',
    salt: new Uint8Array(),
    info: new TextEncoder().encode(info),
  })
  const id = new Uint8Array(await crypto.subtle.deriveBits(hkdf('patra lookup id'), base, 256))
  const key = await crypto.subtle.deriveKey(
    hkdf('patra vault key'),
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
  return { id, lookup: base64url(id), key }
}

// The id is bound into the lock, so that the server cannot give one copy for another.
const gcm = (iv: Bytes, id: Bytes) => ({ name: 'AES-GCM', iv, additionalData: id })

/** The IV, then the locked text with its tag. Each call takes a new IV. */
export async function lock(text: string, { id, key }: Keys): Promise<Bytes> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const sealed = await crypto.subtle.encrypt(gcm(iv, id), key, new TextEncoder().encode(text))
  const bytes = new Uint8Array(IV_BYTES + sealed.byteLength)
  bytes.set(iv)
  bytes.set(new Uint8Array(sealed), IV_BYTES)
  return bytes
}

/** The text of a Locked Copy. It throws when one byte was changed or the code is another one. */
export async function unlock(bytes: Bytes, { id, key }: Keys): Promise<string> {
  const iv = bytes.slice(0, IV_BYTES)
  const text = await crypto.subtle.decrypt(gcm(iv, id), key, bytes.slice(IV_BYTES))
  return new TextDecoder().decode(text)
}
