import { attachDatabasePool } from '@vercel/functions'
import { Pool } from 'pg'
import { migrate } from './migrate.ts'

/** The small part of a Postgres client that the app uses. */
export interface Db {
  query<Row>(sql: string, values?: unknown[]): Promise<Row[]>
}

/** Production and previews share one free database. Each one has its own schema. */
export const schemaFor = (env = process.env.VERCEL_ENV) =>
  env === 'production' ? 'patra' : 'patra_preview'

let opened: Promise<Db> | undefined

/** The database of this server. The first call opens it. */
export function db(): Promise<Db> {
  opened ??= open()
  return opened
}

async function open(): Promise<Db> {
  if (__LOCAL_DB__) return openLocal(process.env.LOCAL_DB_DIR ?? '.data/postgres')
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL_UNPOOLED,
    options: `-c search_path=${schemaFor()}`,
    max: 4,
  })
  attachDatabasePool(pool)
  return {
    async query<Row>(sql: string, values?: unknown[]) {
      return (await pool.query(sql, values)).rows as Row[]
    },
  }
}

/** Postgres inside this process, for tests and for a fresh clone. */
export async function openLocal(folder: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite')
  const { mkdir } = await import('node:fs/promises')
  if (!folder.startsWith('memory:')) await mkdir(folder, { recursive: true })
  const lite = await PGlite.create(folder)
  const local = {
    exec: (sql: string) => lite.exec(sql),
    query: async <Row>(sql: string, values?: unknown[]) =>
      (await lite.query<Row>(sql, values)).rows,
  }
  await migrate(local)
  return local
}
