import type { APIRoute } from 'astro'
import { db } from '../../server/db.ts'

export const prerender = false

/** Does the database answer? For a check after each deploy. */
export const GET: APIRoute = async () => {
  await (await db()).query('select 1')
  return Response.json({ ok: true }, { headers: { 'cache-control': 'public, s-maxage=60' } })
}
