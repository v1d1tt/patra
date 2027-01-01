import type { APIRoute } from 'astro'
import { db } from '../../server/db.ts'
import { token } from '../../server/oauth.ts'

export const prerender = false

/** The token endpoint of OAuth. */
export const POST: APIRoute = async ({ request }) => token(await db(), request)
