// The connections of Assistants: the codes and tokens of docs/adr/0004. The secret of a code or
// token is also its key. The database gets only its lookup id and the Vault Code locked with
// that key, so nothing here opens a Vault without a request that brings the secret.
import { createHash, randomBytes } from 'node:crypto'
import { type Keys, keysOf, lock, readCode, unlock } from '../lib/vault-code.ts'
import type { Db } from './db.ts'
import { rowIdOf } from './vaults.ts'

/** The seconds that each one lives. */
export const LIVES = { code: 5 * 60, access: 60 * 60, refresh: 90 * 24 * 60 * 60 }
/** Connections of one Vault. */
export const MOST_CONNECTIONS = 10
/** Refresh tokens that one connection keeps. An app that asks each hour gets there in 8 days. */
export const MOST_REFRESH_TOKENS = 200
/**
 * The seconds for which a used refresh token still works, because the answer with the new
 * tokens can get lost. A use after that means that two parties hold it.
 */
const GRACE = 60

/** What a token opens: the Locked Copy of one Student, for one request. */
export interface Opened {
  /** The key of the row of the Locked Copy. */
  row: Buffer
  /** The keys of the Vault Code, which lock and unlock the Locked Copy. */
  keys: Keys
}

export interface Tokens {
  access: string
  refresh: string
}

/** 32 random bytes. */
const newSecret = () => randomBytes(32).toString('base64url')

/** The lookup id and the key of a code or token, or null when it cannot be one. */
async function keysOfSecret(secret: string): Promise<Keys | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(secret)) return null
  return keysOf(new Uint8Array(Buffer.from(secret, 'base64url')))
}

/**
 * The Vault Code in the locked bytes, with its keys. Null when the bytes do not open, or when
 * the code in them is not the code of the Vault of the connection.
 */
async function openCode(locked: Uint8Array, secret: Keys, vault: Uint8Array) {
  try {
    const code = await unlock(new Uint8Array(locked), secret)
    const bytes = readCode(code)
    if (!bytes) return null
    const keys = await keysOf(bytes)
    const row = rowIdOf(keys.id)
    return row.equals(vault) ? { code, row, keys } : null
  } catch {
    return null
  }
}

const drop = (db: Db, connection: string) =>
  db.query('delete from connections where id = $1', [connection])

/**
 * Delete what has ended, and connections without a token. A connection that was used in the
 * last 5 minutes stays: between the use of a code and the new tokens it has no token.
 */
async function cleanUp(db: Db) {
  await db.query('delete from tokens where expires_at < now()')
  await db.query(
    `delete from connections c where c.used_at < now() - interval '5 minutes'
       and not exists (select 1 from tokens t where t.connection = c.id)`,
  )
}

export interface NewCode {
  client: string
  name: string
  /** The lookup id of the code. The browser made the code, and the server never saw it. */
  id: Buffer
  locked: Buffer
  challenge: string
  redirectUri: string
}

/** Keep the code of a new connection. */
export async function createCode(db: Db, vault: Buffer, code: NewCode) {
  await cleanUp(db)
  // One statement, so that no clean-up sees the connection without its code.
  const [made] = await db.query<{ connection: string }>(
    `with c as (
       insert into connections (vault, client, name) select id, $2, $3 from vaults where id = $1
       returning id
     )
     insert into tokens (id, connection, kind, locked, challenge, redirect_uri, expires_at)
     select $4, c.id, 'code', $5, $6, $7, now() + make_interval(secs => $8) from c
     returning connection`,
    [
      vault,
      code.client,
      code.name,
      code.id,
      code.locked,
      code.challenge,
      code.redirectUri,
      LIVES.code,
    ],
  )
  if (!made) return 'no copy'
  // Counted after the insert: callers at the same time cannot pass the limit together.
  const over = await db.query(
    `delete from connections
     where id = $1 and (select count(*) from connections where vault = $2) > $3
     returning id`,
    [made.connection, vault, MOST_CONNECTIONS],
  )
  return over.length ? 'full' : 'made'
}

/** A new access token and a new refresh token. Null when the connection just ended. */
async function issue(db: Db, connection: string, vaultCode: string): Promise<Tokens | null> {
  const tokens = { access: newSecret(), refresh: newSecret() }
  const [access, refresh] = await Promise.all(
    [tokens.access, tokens.refresh].map(async secret => {
      const keys = (await keysOfSecret(secret)) as Keys
      return { id: Buffer.from(keys.id), locked: Buffer.from(await lock(vaultCode, keys)) }
    }),
  )
  const rows = await db.query(
    `insert into tokens (id, connection, kind, locked, expires_at)
     select t.id, c.id, t.kind, t.locked, now() + make_interval(secs => t.secs)
     from connections c, (values
       ($2::bytea, 'access', $3::bytea, $4::int), ($5::bytea, 'refresh', $6::bytea, $7::int)
     ) as t(id, kind, locked, secs)
     where c.id = $1
     returning connection`,
    [
      connection,
      access?.id,
      access?.locked,
      LIVES.access,
      refresh?.id,
      refresh?.locked,
      LIVES.refresh,
    ],
  )
  await db.query(
    `delete from tokens where id in (
       select id from tokens where connection = $1 and kind = 'refresh'
       order by expires_at desc offset $2)`,
    [connection, MOST_REFRESH_TOKENS],
  )
  await cleanUp(db)
  return rows.length ? tokens : null
}

export interface Exchange {
  code: string
  client: string
  redirectUri: string
  verifier: string
}

/**
 * The tokens for a code. A code works once: the statement that reads it also deletes it. Each
 * failed check ends the connection.
 */
export async function exchangeCode(db: Db, given: Exchange): Promise<Tokens | null> {
  const secret = await keysOfSecret(given.code)
  if (!secret) return null
  const [code] = await db.query<{
    connection: string
    client: string
    vault: Uint8Array
    locked: Uint8Array
    challenge: string
    redirect_uri: string
    live: boolean
  }>(
    `with used as (
       delete from tokens where id = $1 and kind = 'code'
       returning connection, locked, challenge, redirect_uri, expires_at
     )
     update connections c set used_at = now() from used
     where c.id = used.connection
     returning c.id as connection, c.client, c.vault, used.locked, used.challenge,
       used.redirect_uri, used.expires_at > now() as live`,
    [Buffer.from(secret.id)],
  )
  if (!code) return null
  const challenge = createHash('sha256').update(given.verifier).digest('base64url')
  const fits =
    code.live &&
    code.client === given.client &&
    code.redirect_uri === given.redirectUri &&
    code.challenge === challenge
  const opened = fits ? await openCode(code.locked, secret, code.vault) : null
  if (!opened) {
    await drop(db, code.connection)
    return null
  }
  return issue(db, code.connection, opened.code)
}

/**
 * New tokens for a refresh token. A used one works for some seconds more. After that, its use
 * ends the whole connection.
 */
export async function refreshTokens(db: Db, token: string, client: string): Promise<Tokens | null> {
  const secret = await keysOfSecret(token)
  if (!secret) return null
  // `used_at` in `returning` is the new value: the first use, now or before.
  const [row] = await db.query<{
    connection: string
    vault: Uint8Array
    locked: Uint8Array
    good: boolean
  }>(
    `update tokens t set used_at = coalesce(t.used_at, now())
     from connections c
     where t.id = $1 and t.kind = 'refresh' and t.expires_at > now()
       and c.id = t.connection and c.client = $2
     returning t.connection, c.vault, t.locked,
       t.used_at > now() - make_interval(secs => $3) as good`,
    [Buffer.from(secret.id), client, GRACE],
  )
  if (!row) return null
  const opened = row.good ? await openCode(row.locked, secret, row.vault) : null
  if (!opened) {
    await drop(db, row.connection)
    return null
  }
  await db.query('update connections set used_at = now() where id = $1', [row.connection])
  return issue(db, row.connection, opened.code)
}

/** What an access token opens, or null when it is not good. */
export async function openToken(db: Db, token: string) {
  const secret = await keysOfSecret(token)
  if (!secret) return null
  const [row] = await db.query<{
    client: string
    vault: Uint8Array
    locked: Uint8Array
    expires: number
  }>(
    `update connections c set used_at = now() from tokens t
     where t.id = $1 and t.kind = 'access' and t.expires_at > now() and c.id = t.connection
     returning c.client, c.vault, t.locked, extract(epoch from t.expires_at)::float8 as expires`,
    [Buffer.from(secret.id)],
  )
  if (!row) return null
  const opened = await openCode(row.locked, secret, row.vault)
  if (!opened) return null
  const { keys } = opened
  return { client: row.client, expires: Math.floor(row.expires), row: opened.row, keys }
}

/** One connection, as the page You shows it. */
export interface Connection {
  id: string
  name: string
  /** The host of the client. */
  host: string
  madeOn: string
  usedAt: string
}

const TIME = `'YYYY-MM-DD"T"HH24:MI:SS"Z"'`

/** The connections of one Vault that hold a token. A code that was never used is not one. */
export async function listConnections(db: Db, vault: Buffer): Promise<Connection[]> {
  const rows = await db.query<Omit<Connection, 'host'> & { client: string }>(
    `select id, name, client,
       to_char(created_at at time zone 'utc', ${TIME}) as "madeOn",
       to_char(used_at at time zone 'utc', ${TIME}) as "usedAt"
     from connections c
     where vault = $1 and exists (
       select 1 from tokens t
       where t.connection = c.id and t.kind <> 'code' and t.expires_at > now())
     order by created_at desc, id`,
    [vault],
  )
  return rows.map(({ client, ...row }) => ({ ...row, host: new URL(client).host }))
}

/** End one connection. Only the Vault that owns it can. */
export async function disconnect(db: Db, vault: Buffer, id: string) {
  await db.query('delete from connections where id = $1 and vault = $2', [id, vault])
}
