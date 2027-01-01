import type { APIRoute } from 'astro'
import { db } from '../../server/db.ts'
import { deleteVault, getVault, putVault } from '../../server/vaults.ts'

export const prerender = false

/** The Locked Copy of one Student. The browser locks it, and the server cannot open it. */
export const GET: APIRoute = async ({ request }) => getVault(await db(), request)
export const PUT: APIRoute = async ({ request }) => putVault(await db(), request)
export const DELETE: APIRoute = async ({ request }) => deleteVault(await db(), request)
