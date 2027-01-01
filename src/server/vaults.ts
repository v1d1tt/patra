// The Locked Copies. The server keeps bytes that it cannot open, under the hash of a lookup id.
import { createHash } from 'node:crypto'
import type { Db } from './db.ts'

export const LIMITS = {
  /** The bytes of one copy. */
  size: 512 * 1024,
  /** New copies in one day, for all callers together. */
  newADay: 200,
  /** The bytes of all copies. Above this, no write may add to them. */
  held: 300 * 1024 * 1024,
}

/** An IV, a tag and at least one byte of text. */
const LEAST_BYTES = 12 + 16 + 1
const HELD = 'select coalesce(sum(octet_length(bytes)), 0) from vaults'

const answer = (status: number, body: BodyInit | null = null, headers?: Record<string, string>) =>
  new Response(body, { status, headers: { 'cache-control': 'no-store', ...headers } })
const tag = (version: number) => ({ etag: `"${version}"` })

const noId = () => answer(401, 'Send the lookup id of the copy.')
const doesNotFit = () => answer(412, 'The copy on the server changed. Read it again.')

/** The key of the row of a copy. A copy of the database alone does not give the lookup id. */
export const rowIdOf = (lookup: Uint8Array) => createHash('sha256').update(lookup).digest()

/**
 * The key of the row that a request asks for. The lookup id comes in a header and never in the
 * address, so that it is not in logs.
 */
export function rowId(request: Request): Buffer | null {
  const lookup = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get('authorization') ?? '')
  if (!lookup?.[1]) return null
  return rowIdOf(Buffer.from(lookup[1], 'base64url'))
}

/** The body, or null when it is longer than the limit. The length header alone is not proof. */
export async function bodyUpTo(request: Request, most: number): Promise<Buffer | null> {
  if (Number(request.headers.get('content-length')) > most) return null
  const parts: Uint8Array[] = []
  let size = 0
  for await (const part of request.body ?? []) {
    size += part.length
    if (size > most) return null
    parts.push(part)
  }
  return Buffer.concat(parts)
}

/** The bytes of one copy and their version. A read counts as a use of the copy. */
export async function readCopy(db: Db, id: Buffer) {
  const [copy] = await db.query<{ bytes: Uint8Array<ArrayBuffer>; version: number }>(
    'update vaults set used_at = now() where id = $1 returning bytes, version',
    [id],
  )
  return copy
}

export async function getVault(db: Db, request: Request): Promise<Response> {
  const id = rowId(request)
  if (!id) return noId()
  const copy = await readCopy(db, id)
  if (!copy) return answer(404, 'There is no copy.')
  return answer(200, new Uint8Array(copy.bytes), {
    'content-type': 'application/octet-stream',
    ...tag(copy.version),
  })
}

const versionOf = async (db: Db, id: Buffer) =>
  (await db.query<{ version: number }>('select version from vaults where id = $1', [id]))[0]
    ?.version

/**
 * A new copy. The count of the day and the size of the table are checked in the statement that
 * writes, so that callers at the same time cannot pass a limit together.
 */
async function create(db: Db, id: Buffer, bytes: Buffer, limits: typeof LIMITS) {
  await db.query(`delete from vaults where used_at < now() - interval '18 months'`)
  await db.query('delete from vault_days where day < current_date')
  const made = await db.query(
    `with place as (
       insert into vault_days as d (day, made)
       select current_date, 1
       where not exists (select 1 from vaults where id = $1::bytea) and (${HELD}) <= $4::bigint
       on conflict (day) do update set made = d.made + 1 where d.made < $3::int
       returning day
     )
     insert into vaults (id, bytes) select $1::bytea, $2::bytea from place
     on conflict (id) do nothing
     returning version`,
    [id, bytes, limits.newADay, limits.held],
  )
  if (made.length) return answer(201, null, tag(1))
  if ((await versionOf(db, id)) !== undefined) return doesNotFit()
  return answer(503, 'The server takes no new copy now. Try again tomorrow.')
}

/**
 * A change of a copy. It happens only when nobody changed the copy after the caller read it.
 * The answer is the new version, or why nothing changed: 'changed' for another version, 'full'
 * for a copy that may not grow now.
 */
export async function replaceCopy(
  db: Db,
  id: Buffer,
  bytes: Buffer,
  version: number,
  held = LIMITS.held,
): Promise<number | 'changed' | 'full'> {
  const [changed] = await db.query<{ version: number }>(
    `update vaults set bytes = $2::bytea, version = version + 1, written_at = now(), used_at = now()
     where id = $1 and version = $3
       and (octet_length($2::bytea) <= octet_length(bytes) or (${HELD}) <= $4::bigint)
     returning version`,
    [id, bytes, version, held],
  )
  if (changed) return changed.version
  return (await versionOf(db, id)) !== version ? 'changed' : 'full'
}

export async function putVault(db: Db, request: Request, limits = LIMITS): Promise<Response> {
  const id = rowId(request)
  if (!id) return noId()
  const ifNone = request.headers.get('if-none-match')
  const ifMatch = request.headers.get('if-match')
  if (ifNone === null && ifMatch === null) {
    return answer(428, "Send 'if-none-match: *' or 'if-match' with the version.")
  }
  const version = /^"([1-9]\d{0,8})"$/.exec(ifMatch ?? '')?.[1]
  if (ifNone !== '*' && !version) return doesNotFit()
  const bytes = await bodyUpTo(request, limits.size)
  if (!bytes) return answer(413, 'The copy is too large.')
  if (bytes.length < LEAST_BYTES) return answer(400, 'This is not a locked copy.')
  if (ifNone === '*') return create(db, id, bytes, limits)
  const done = await replaceCopy(db, id, bytes, Number(version), limits.held)
  if (done === 'changed') return doesNotFit()
  if (done === 'full') return answer(503, 'The server has no room for a larger copy now.')
  return answer(204, null, tag(done))
}

export async function deleteVault(db: Db, request: Request): Promise<Response> {
  const id = rowId(request)
  if (!id) return noId()
  await db.query('delete from vaults where id = $1', [id])
  return answer(204)
}
