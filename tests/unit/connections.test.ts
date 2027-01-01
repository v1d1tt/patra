import { createHash, randomBytes } from 'node:crypto'
import { beforeEach, expect, test } from 'vitest'
import { keysOf, lock, newCode, readCode, unlock } from '../../src/lib/vault-code.ts'
import {
  createCode,
  disconnect,
  exchangeCode,
  LIVES,
  listConnections,
  MOST_REFRESH_TOKENS,
  openToken,
  refreshTokens,
} from '../../src/server/connections.ts'
import { type Db, openLocal } from '../../src/server/db.ts'
import { rowIdOf } from '../../src/server/vaults.ts'

let db: Db
beforeEach(async () => {
  db = await openLocal('memory://')
})

const CLIENT = 'https://claude.ai/oauth/invented-client'
const BACK = 'https://claude.ai/api/mcp/auth_callback'

/** A Student with a Locked Copy on the server. */
async function student() {
  const code = newCode()
  const keys = await keysOf(readCode(code) ?? new Uint8Array())
  const row = rowIdOf(keys.id)
  await db.query('insert into vaults (id, bytes) values ($1, $2)', [row, Buffer.alloc(40)])
  return { code, keys, row }
}
type Student = Awaited<ReturnType<typeof student>>

const secretKeys = (secret: string) => keysOf(new Uint8Array(Buffer.from(secret, 'base64url')))

/** What the page /connect does: a code of 32 bytes, and the Vault Code locked with it. */
async function connect(who: Student, lockedText = who.code) {
  const code = randomBytes(32).toString('base64url')
  const verifier = randomBytes(32).toString('base64url')
  const keys = await secretKeys(code)
  const made = await createCode(db, who.row, {
    client: CLIENT,
    name: 'Invented Assistant',
    id: Buffer.from(keys.id),
    locked: Buffer.from(await lock(lockedText, keys)),
    challenge: createHash('sha256').update(verifier).digest('base64url'),
    redirectUri: BACK,
  })
  return { made, given: { code, client: CLIENT, redirectUri: BACK, verifier } }
}

async function connected(who: Student) {
  const { given } = await connect(who)
  const tokens = await exchangeCode(db, given)
  if (!tokens) throw new Error('no tokens')
  return tokens
}

const count = async (table: 'connections' | 'tokens') =>
  (await db.query<{ n: number }>(`select count(*)::int as n from ${table}`))[0]?.n
/** Move all times back, as if this many seconds passed. */
const wait = async (seconds: number) => {
  for (const [table, column] of [
    ['tokens', 'expires_at'],
    ['tokens', 'used_at'],
    ['connections', 'used_at'],
  ]) {
    await db.query(`update ${table} set ${column} = ${column} - make_interval(secs => $1::int)`, [
      seconds,
    ])
  }
}

test('a code gives two tokens, and an access token opens the Locked Copy', async () => {
  const who = await student()
  const { access, refresh } = await connected(who)
  expect(access).toMatch(/^[A-Za-z0-9_-]{43}$/)
  expect(refresh).not.toBe(access)
  const opened = await openToken(db, access)
  expect(opened?.row).toEqual(who.row)
  expect(opened?.client).toBe(CLIENT)
  expect(opened?.expires).toBeGreaterThan(Date.now() / 1000 + LIVES.access - 60)
  // The keys are those of the Vault Code of the Student.
  const locked = await lock('a Vault', who.keys)
  expect(await unlock(locked, opened?.keys as never)).toBe('a Vault')
})

test('a code works once', async () => {
  const { given } = await connect(await student())
  expect(await exchangeCode(db, given)).not.toBeNull()
  expect(await exchangeCode(db, given)).toBeNull()
})

test('an old code gives nothing', async () => {
  const { given } = await connect(await student())
  await wait(LIVES.code + 1)
  expect(await exchangeCode(db, given)).toBeNull()
  expect(await count('connections')).toBe(0)
})

test.each([
  ['verifier', { verifier: randomBytes(32).toString('base64url') }],
  ['client', { client: 'https://claude.ai/oauth/other' }],
  ['redirect address', { redirectUri: 'https://claude.ai/other' }],
])('another %s gives nothing, and the code is burnt', async (_, wrong) => {
  const { given } = await connect(await student())
  expect(await exchangeCode(db, { ...given, ...wrong })).toBeNull()
  expect(await exchangeCode(db, given)).toBeNull()
  expect(await count('connections')).toBe(0)
  expect(await count('tokens')).toBe(0)
})

test('locked bytes that hold the Vault Code of another Vault give no token', async () => {
  const [who, other] = [await student(), await student()]
  const { given } = await connect(who, other.code)
  expect(await exchangeCode(db, given)).toBeNull()
  expect(await count('connections')).toBe(0)
})

test('locked bytes that hold no Vault Code give no token', async () => {
  const { given } = await connect(await student(), 'not a code')
  expect(await exchangeCode(db, given)).toBeNull()
})

test('only an access token opens: not a code, not a refresh token, not another text', async () => {
  const who = await student()
  const { given } = await connect(who)
  expect(await openToken(db, given.code)).toBeNull()
  const tokens = await exchangeCode(db, given)
  expect(await openToken(db, tokens?.refresh ?? '')).toBeNull()
  expect(await openToken(db, '')).toBeNull()
  expect(await openToken(db, randomBytes(32).toString('base64url'))).toBeNull()
  expect(await openToken(db, `${tokens?.access}A`)).toBeNull()
})

test('an access token ends after one hour', async () => {
  const { access } = await connected(await student())
  await wait(LIVES.access - 60)
  expect(await openToken(db, access)).not.toBeNull()
  await wait(61)
  expect(await openToken(db, access)).toBeNull()
})

test('a token of one Vault opens only that Vault', async () => {
  const [first, second] = [await student(), await student()]
  const tokens = [await connected(first), await connected(second)]
  expect((await openToken(db, tokens[0]?.access ?? ''))?.row).toEqual(first.row)
  expect((await openToken(db, tokens[1]?.access ?? ''))?.row).toEqual(second.row)
  // Even when the row of a connection is moved to another Vault, the token does not open it.
  await db.query('update connections set vault = $1 where vault = $2', [second.row, first.row])
  expect(await openToken(db, tokens[0]?.access ?? '')).toBeNull()
  expect(await refreshTokens(db, tokens[0]?.refresh ?? '', CLIENT)).toBeNull()
})

test('a refresh gives new tokens, and they work', async () => {
  const first = await connected(await student())
  const next = await refreshTokens(db, first.refresh, CLIENT)
  expect(next?.access).not.toBe(first.access)
  expect(next?.refresh).not.toBe(first.refresh)
  expect(await openToken(db, next?.access ?? '')).not.toBeNull()
  expect(await refreshTokens(db, next?.refresh ?? '', CLIENT)).not.toBeNull()
})

test('a refresh token of another client gives nothing and changes nothing', async () => {
  const { refresh } = await connected(await student())
  expect(await refreshTokens(db, refresh, 'https://claude.ai/oauth/other')).toBeNull()
  expect(await refreshTokens(db, refresh, CLIENT)).not.toBeNull()
})

test('a used refresh token works for 60 seconds, and then its use ends the connection', async () => {
  const first = await connected(await student())
  const next = await refreshTokens(db, first.refresh, CLIENT)
  await wait(30)
  const again = await refreshTokens(db, first.refresh, CLIENT)
  expect(again).not.toBeNull()
  // 61 seconds after the first use, not after the second one.
  await wait(31)
  expect(await refreshTokens(db, first.refresh, CLIENT)).toBeNull()
  expect(await count('connections')).toBe(0)
  for (const tokens of [first, next, again]) {
    expect(await openToken(db, tokens?.access ?? '')).toBeNull()
    expect(await refreshTokens(db, tokens?.refresh ?? '', CLIENT)).toBeNull()
  }
})

test('one connection keeps only the newest 200 refresh tokens, and the last one works', async () => {
  let tokens = await connected(await student())
  const first = tokens.refresh
  for (let n = 0; n < MOST_REFRESH_TOKENS + 5; n++) {
    await wait(1)
    tokens = (await refreshTokens(db, tokens.refresh, CLIENT)) ?? tokens
  }
  const [kept] = await db.query("select count(*)::int as n from tokens where kind = 'refresh'")
  expect(kept).toEqual({ n: MOST_REFRESH_TOKENS })
  expect(await refreshTokens(db, first, CLIENT)).toBeNull()
  expect(await refreshTokens(db, tokens.refresh, CLIENT)).not.toBeNull()
})

test('a refresh token ends after 90 days', async () => {
  const { refresh } = await connected(await student())
  await wait(LIVES.refresh + 1)
  expect(await refreshTokens(db, refresh, CLIENT)).toBeNull()
})

test('a new pair deletes what has ended, and connections without a token', async () => {
  const who = await student()
  await connected(who)
  await wait(LIVES.refresh + 1)
  await connected(who)
  expect(await count('connections')).toBe(1)
  expect(await count('tokens')).toBe(2)
})

test('one Vault has at most 10 connections', async () => {
  const who = await student()
  for (let n = 0; n < 10; n++) expect((await connect(who)).made).toBe('made')
  expect((await connect(who)).made).toBe('full')
  expect(await count('connections')).toBe(10)
  expect((await connect(await student())).made).toBe('made')
})

test('no connection for a Vault that the server does not have', async () => {
  const who = await student()
  await db.query('delete from vaults')
  expect((await connect(who)).made).toBe('no copy')
  expect(await count('connections')).toBe(0)
})

test('a Locked Copy that is gone ends all its connections', async () => {
  const who = await student()
  const { access, refresh } = await connected(who)
  await db.query('delete from vaults where id = $1', [who.row])
  expect(await openToken(db, access)).toBeNull()
  expect(await refreshTokens(db, refresh, CLIENT)).toBeNull()
  expect(await count('connections')).toBe(0)
  expect(await count('tokens')).toBe(0)
})

test('the list shows used connections, and only their Vault can end one', async () => {
  const [who, other] = [await student(), await student()]
  const tokens = await connected(who)
  await connect(who)
  const [shown, ...more] = await listConnections(db, who.row)
  expect(more).toEqual([])
  expect(shown).toMatchObject({ name: 'Invented Assistant', host: 'claude.ai' })
  expect(shown?.madeOn).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/)
  expect(await listConnections(db, other.row)).toEqual([])

  await disconnect(db, other.row, shown?.id ?? '')
  expect(await openToken(db, tokens.access)).not.toBeNull()
  await disconnect(db, who.row, shown?.id ?? '')
  expect(await openToken(db, tokens.access)).toBeNull()
  expect(await refreshTokens(db, tokens.refresh, CLIENT)).toBeNull()
  expect(await listConnections(db, who.row)).toEqual([])
})

test('the rows hold no code, no token and no Vault Code', async () => {
  const who = await student()
  const { given } = await connect(who)
  const tokens = await connected(who)
  const rows = [
    ...(await db.query<Record<string, unknown>>('select * from tokens')),
    ...(await db.query<Record<string, unknown>>('select * from connections')),
  ]
  const text = rows
    .flatMap(row => Object.values(row))
    .map(value =>
      value instanceof Uint8Array
        ? `${Buffer.from(value).toString('latin1')} ${Buffer.from(value).toString('base64url')}`
        : String(value),
    )
    .join(' ')
  for (const secret of [given.code, tokens.access, tokens.refresh, who.code, who.keys.lookup]) {
    expect(text).not.toContain(secret)
    expect(text).not.toContain(secret.replaceAll('-', ''))
  }
})
