import { readdir, readFile } from 'node:fs/promises'

export interface Migratable {
  exec(sql: string): Promise<unknown>
  query<Row>(sql: string, values?: unknown[]): Promise<Row[]>
}

/** Run each file of db/migrations once, in the order of its name. */
export async function migrate(db: Migratable, folder = 'db/migrations'): Promise<string[]> {
  await db.exec(
    'create table if not exists migrations (name text primary key, ran_at timestamptz not null default now())',
  )
  const done = new Set(
    (await db.query<{ name: string }>('select name from migrations')).map(row => row.name),
  )
  const names = (await readdir(folder)).filter(name => name.endsWith('.sql') && !done.has(name))
  for (const name of names.sort()) {
    const sql = await readFile(`${folder}/${name}`, 'utf8')
    await db.exec(`begin; ${sql}; insert into migrations (name) values ('${name}'); commit;`)
  }
  return names
}
