import type { APIRoute } from 'astro'
import { db } from '../../server/db.ts'
import { sharedList } from '../../server/openings.ts'
import { sources } from '../../server/sources/all.ts'

export const prerender = false

/** The Shared List. The network of the host keeps the answer, so most visits skip the database. */
export const GET: APIRoute = async () => {
  const list = await sharedList(await db(), sources)
  const changesSoon = list.sources.some(({ reading }) => reading)
  const keep = changesSoon ? 's-maxage=2' : 's-maxage=300, stale-while-revalidate=86400'
  return Response.json(list, { headers: { 'cache-control': `public, max-age=0, ${keep}` } })
}
