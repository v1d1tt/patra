import type { APIRoute } from 'astro'
import { discovery } from '../../../server/oauth.ts'

export const prerender = false

/** Public: how a client signs in (docs/adr/0004). */
export const ALL: APIRoute = ({ request }) => discovery(request)
