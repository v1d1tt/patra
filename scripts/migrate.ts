import { Client } from 'pg'
import { schemaFor } from '../src/server/db.ts'
import { migrate } from '../src/server/migrate.ts'

// Runs in the Vercel build, before the new code goes live.
const schema = schemaFor()
const client = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED })
await client.connect()
try {
  // Two builds at the same time wait for each other.
  await client.query('select pg_advisory_lock(7282)')
  await client.query(`create schema if not exists ${schema}`)
  await client.query(`set search_path to ${schema}`)
  const ran = await migrate({
    exec: sql => client.query(sql),
    query: async (sql, values) => (await client.query(sql, values)).rows,
  })
  console.log(`${schema}: ${ran.length ? ran.join(', ') : 'nothing to migrate'}`)
} finally {
  await client.end()
}
