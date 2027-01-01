import type { APIRoute } from 'astro'
import { db } from '../../server/db.ts'
import { sharedList } from '../../server/openings.ts'
import { sources } from '../../server/sources/all.ts'

export const prerender = false

/** The Shared List. The network of the host keeps the answer, so most visits skip the database. */
export const GET: APIRoute = async () =>
  Response.json(await sharedList(await db(), sources), {
    headers: { 'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400' },
  })
