import type { APIRoute } from 'astro'
import { db } from '../../server/db.ts'
import { connections, end } from '../../server/oauth.ts'

export const prerender = false

/** The connections of one Vault, for the page You. */
export const GET: APIRoute = async ({ request }) => connections(await db(), request)
export const DELETE: APIRoute = async ({ request }) => end(await db(), request)
