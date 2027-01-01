import type { APIRoute } from 'astro'
import { assistant } from '../server/assistant.ts'
import { db } from '../server/db.ts'
import { sources } from '../server/sources/all.ts'

export const prerender = false

/** The MCP server for a Student's own Assistant. It needs an access token (docs/adr/0004). */
export const ALL: APIRoute = async ({ request }) => assistant(await db(), sources, request)
