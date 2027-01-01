import type { APIRoute } from 'astro'
import { db } from '../../server/db.ts'
import { allow, who } from '../../server/oauth.ts'

export const prerender = false

/** For the page /connect: who asks, and the consent of the Student. */
export const GET: APIRoute = ({ request }) => who(request)
export const POST: APIRoute = async ({ request }) => allow(await db(), request)
