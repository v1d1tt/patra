import { createHash, randomBytes } from 'node:crypto'
import { beforeEach, expect, test } from 'vitest'
import { type Db, openLocal } from '../../src/server/db.ts'
import { deleteVault, getVault, LIMITS, putVault } from '../../src/server/vaults.ts'

let db: Db
beforeEach(async () => {
  db = await openLocal('memory://')
})

const someId = () => randomBytes(32).toString('base64url')
const id = someId()
const copy = (fill: number, length = 100) => new Uint8Array(length).fill(fill)

const request = (method: string, headers: Record<string, string>, body?: BodyInit) =>
  new Request('http://localhost/api/vault', {
    method,
    headers,
    body: body ?? null,
    duplex: 'half',
  } as RequestInit)
const auth = (lookup = id) => ({ authorization: `Bearer ${lookup}` })
const NEW = { 'if-none-match': '*' }
const at = (version: number | string) => ({ 'if-match': `"${version}"` })

const get = (lookup = id) => getVault(db, request('GET', auth(lookup)))
const put = (condition: object, body: BodyInit, lookup = id, limits = LIMITS) =>
  putVault(db, request('PUT', { ...auth(lookup), ...condition }, body), limits)
const remove = (lookup = id) => deleteVault(db, request('DELETE', auth(lookup)))
const stored = async () => new Uint8Array(await (await get()).arrayBuffer())
const count = async () =>
  (await db.query<{ n: number }>('select count(*)::int as n from vaults'))[0]?.n

test('a new copy, then a change, then a read, then the end of it', async () => {
  expect((await get()).status).toBe(404)
  const made = await put(NEW, copy(1))
  expect(made.status).toBe(201)
  expect(made.headers.get('etag')).toBe('"1"')

  const read = await get()
  expect(read.status).toBe(200)
  expect(read.headers.get('etag')).toBe('"1"')
  expect(read.headers.get('content-type')).toBe('application/octet-stream')
  expect(new Uint8Array(await read.arrayBuffer())).toEqual(copy(1))

  const changed = await put(at(1), copy(2, 200))
  expect(changed.status).toBe(204)
  expect(changed.headers.get('etag')).toBe('"2"')
  expect(await stored()).toEqual(copy(2, 200))

  expect((await remove()).status).toBe(204)
  expect((await get()).status).toBe(404)
  expect((await remove()).status).toBe(204)
})

test('no answer is kept, and no cookie is set', async () => {
  const answers = [
    await put(NEW, copy(1)),
    await get(),
    await put(at(9), copy(1)),
    await remove(),
    await get(),
    await get('bad'),
  ]
  for (const answer of answers) {
    expect(answer.headers.get('cache-control')).toBe('no-store')
    expect(answer.headers.get('set-cookie')).toBeNull()
  }
})

test('the database has only the hash of the lookup id', async () => {
  await put(NEW, copy(1))
  const [row] = await db.query<{ id: Uint8Array }>('select id from vaults')
  const lookup = Buffer.from(id, 'base64url')
  if (!row) throw new Error('no row')
  expect(Buffer.from(row.id)).toEqual(createHash('sha256').update(lookup).digest())
  expect(Buffer.from(row.id)).not.toEqual(lookup)
})

test('a lookup id of another shape is 401 for each method', async () => {
  await put(NEW, copy(1))
  const bad: Record<string, string>[] = [
    {},
    { authorization: id },
    { authorization: `Basic ${id}` },
    auth(''),
    auth(id.slice(1)),
    auth(`${id}A`),
    auth(`${id.slice(1)}+`),
    auth(`${id.slice(1)}=`),
  ]
  for (const headers of bad) {
    const answers = [
      await getVault(db, request('GET', headers)),
      await putVault(db, request('PUT', { ...headers, ...at(1) }, copy(2))),
      await deleteVault(db, request('DELETE', headers)),
    ]
    expect(answers.map(answer => answer.status)).toEqual([401, 401, 401])
  }
  expect(await stored()).toEqual(copy(1))
})

test('another lookup id gets nothing and changes nothing', async () => {
  await put(NEW, copy(1))
  const other = someId()
  expect((await get(other)).status).toBe(404)
  expect((await put(at(1), copy(2), other)).status).toBe(412)
  expect((await remove(other)).status).toBe(204)
  expect(await stored()).toEqual(copy(1))
})

test('a write needs a condition, and the condition must fit', async () => {
  expect((await put({}, copy(1))).status).toBe(428)
  expect((await put(at(1), copy(1))).status).toBe(412)
  expect(await count()).toBe(0)
  await put(NEW, copy(1))
  expect((await put({}, copy(2))).status).toBe(428)
  expect((await put(NEW, copy(2))).status).toBe(412)
  for (const wrong of [at(2), at(0), at('x'), { 'if-match': '1' }, { 'if-match': '*' }]) {
    expect((await put(wrong, copy(2))).status).toBe(412)
  }
  expect((await put({ 'if-none-match': '"1"' }, copy(2))).status).toBe(412)
  expect(await stored()).toEqual(copy(1))
})

test('two writers at the same time: one wins, the other gets 412', async () => {
  await put(NEW, copy(1))
  const answers = await Promise.all([put(at(1), copy(2)), put(at(1), copy(3))])
  expect(answers.map(answer => answer.status).sort()).toEqual([204, 412])
  const winner = answers[0]?.status === 204 ? 2 : 3
  expect(await stored()).toEqual(copy(winner))
})

test('two new copies with one lookup id at the same time: one is made', async () => {
  const answers = await Promise.all([put(NEW, copy(1)), put(NEW, copy(2))])
  expect(answers.map(answer => answer.status).sort()).toEqual([201, 412])
  expect(await count()).toBe(1)
})

test('over 512 KB is 413, by the length header and by the real length', async () => {
  const most = 512 * 1024
  expect((await put(NEW, copy(1, most + 1))).status).toBe(413)
  const claims = { ...NEW, 'content-length': String(most + 1) }
  expect((await put(claims, copy(1, 100))).status).toBe(413)
  // A stream has no length header: only the count of the bytes can stop it.
  let sent = 0
  const endless = new ReadableStream({
    pull(stream) {
      sent += 64 * 1024
      stream.enqueue(copy(1, 64 * 1024))
    },
  })
  expect((await put(NEW, endless)).status).toBe(413)
  expect(sent).toBeLessThan(2 * most)
  expect(await count()).toBe(0)
  expect((await put(NEW, copy(1, most))).status).toBe(201)
})

test('bytes that are too few to be a locked copy are refused', async () => {
  expect((await put(NEW, copy(1, 28))).status).toBe(400)
  expect((await put(NEW, copy(1, 29))).status).toBe(201)
})

test('only so many new copies in a day, for all callers together', async () => {
  const limits = { ...LIMITS, newADay: 2 }
  const ask = () => put(NEW, copy(1), someId(), limits)
  const answers = await Promise.all([ask(), ask(), ask(), ask()])
  expect(answers.map(answer => answer.status).sort()).toEqual([201, 201, 503, 503])
  const full = answers.find(answer => answer.status === 503)
  expect(await full?.text()).toBe('The server takes no new copy now. Try again tomorrow.')
  expect(await count()).toBe(2)
})

test('a deleted copy does not give its place of the day back', async () => {
  const limits = { ...LIMITS, newADay: 1 }
  await put(NEW, copy(1), id, limits)
  await remove()
  expect((await put(NEW, copy(1), id, limits)).status).toBe(503)
})

test('the next day takes new copies again', async () => {
  const limits = { ...LIMITS, newADay: 1 }
  await put(NEW, copy(1), id, limits)
  expect((await put(NEW, copy(1), someId(), limits)).status).toBe(503)
  await db.query('update vault_days set day = day - 1')
  expect((await put(NEW, copy(1), someId(), limits)).status).toBe(201)
})

test('a full table takes no new copy and no larger one, but a copy can still change', async () => {
  const limits = { ...LIMITS, held: 150 }
  await put(NEW, copy(1, 100), id, limits)
  await put(NEW, copy(1, 100), someId(), limits)
  expect((await put(NEW, copy(1), someId(), limits)).status).toBe(503)
  expect((await put(at(1), copy(2, 101), id, limits)).status).toBe(503)
  expect((await put(at(1), copy(2, 100), id, limits)).status).toBe(204)
  expect((await put(at(2), copy(3, 50), id, limits)).status).toBe(204)
  // A wrong version is still 412, so that the browser reads again.
  expect((await put(at(1), copy(4, 101), id, limits)).status).toBe(412)
})

test('a table that holds just the limit still takes a copy', async () => {
  const limits = { ...LIMITS, held: 100 }
  await put(NEW, copy(1, 100), id, limits)
  expect((await put(NEW, copy(1), someId(), limits)).status).toBe(201)
})

test('the limits are the ones of the table of routes', () => {
  expect(LIMITS).toEqual({ size: 524_288, newADay: 200, held: 314_572_800 })
})

test('a new copy deletes the copies that nobody used for 18 months', async () => {
  const [old, read, written] = [someId(), someId(), someId()]
  for (const lookup of [old, read, written]) await put(NEW, copy(1), lookup)
  await db.query(`update vaults set used_at = now() - interval '18 months 1 day'`)
  // A read and a write both count as use.
  await get(read)
  await put(at(1), copy(2), written)
  expect(await count()).toBe(3)
  await put(NEW, copy(1))
  expect((await get(old)).status).toBe(404)
  expect((await get(read)).status).toBe(200)
  expect((await get(written)).status).toBe(200)
})

test('a copy that was used 17 months ago stays', async () => {
  const other = someId()
  await put(NEW, copy(1), other)
  await db.query(`update vaults set used_at = now() - interval '17 months'`)
  await put(NEW, copy(1))
  expect((await get(other)).status).toBe(200)
})
