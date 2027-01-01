import type { Db } from './db.ts'
import { type Row, readPostings } from './reader.ts'
import type { RawPosting, Source } from './sources/source.ts'

/** One step of a Refresh, for the page that waits. */
export type Step =
  | { source: string; state: 'reading'; seen: number }
  | { source: string; state: 'done'; open: number; fresh: number }
  | { source: string; state: 'failed' }
  /** Somebody read it a short time ago, or reads it now. */
  | { source: string; state: 'rests' }

const TIME_FOR_ONE_SOURCE = 90_000
/** The new row of a posting has no lines, and the old one has them. */
const UNREAD = 'cardinality(excluded.lines) = 0 and cardinality(p.lines) > 0'

/**
 * Take the right to read one Source. Only one caller gets it: the check and the change are one
 * statement. A good read rests for 4 hours, a bad one for 10 minutes. A read that never ended
 * is free again after 5 minutes.
 */
async function claim(db: Db, source: string): Promise<boolean> {
  const rows = await db.query(
    `insert into refreshes as r (source, reading_since, tried_at) values ($1, now(), now())
     on conflict (source) do update set reading_since = now(), tried_at = now()
     where case
       when r.reading_since is not null then r.reading_since < now() - interval '5 minutes'
       when r.error is not null then r.tried_at < now() - interval '10 minutes'
       else r.tried_at < now() - interval '4 hours'
     end
     returning source`,
    [source],
  )
  return rows.length === 1
}

/**
 * Save what the Source has now. Postings that it no longer has are marked as gone, but not
 * those whose id starts as one in `keep`: they could not be read. A posting that comes without
 * its lines keeps the lines and Facts of the last good read.
 */
async function save(db: Db, source: string, rows: Row[], keep: string[]): Promise<number> {
  const [count] = await db.query<{ fresh: number }>(
    `with read as (
       select distinct on (id) * from jsonb_to_recordset($2::jsonb) as r(
         id text, title text, company text, "companyUrl" text, url text, work text[],
         lines text[], facts jsonb, "postedOn" date, "closesOn" date)
     ), saved as (
       insert into postings as p (id, source, title, company, company_url, url, work, lines, facts,
         posted_on, closes_on, first_seen, last_seen)
       select id, $1, title, company, "companyUrl", url, work, lines, facts,
         "postedOn", "closesOn", now(), now() from read
       on conflict (id) do update set title = excluded.title, company = excluded.company,
         company_url = excluded.company_url, url = excluded.url, work = excluded.work,
         lines = case when ${UNREAD} then p.lines else excluded.lines end,
         facts = case when ${UNREAD} then p.facts else excluded.facts end,
         closes_on = case when ${UNREAD} then p.closes_on else excluded.closes_on end,
         posted_on = excluded.posted_on, last_seen = now(), gone_at = null
       returning p.first_seen = now() as fresh
     ), gone as (
       update postings set gone_at = now()
       where source = $1 and gone_at is null and id not in (select id from read)
         and not exists (
           select from jsonb_array_elements_text($3::jsonb) as k(start)
           where starts_with(postings.id, k.start))
     )
     select count(*) filter (where fresh)::int as fresh from saved`,
    [source, JSON.stringify(rows), JSON.stringify(keep)],
  )
  return count?.fresh ?? 0
}

async function readOne(db: Db, source: Source, tell: (step: Step) => void) {
  if (!(await claim(db, source.id))) return tell({ source: source.id, state: 'rests' })
  let error: string | null = null
  try {
    const postings: RawPosting[] = []
    const keep: string[] = []
    const signal = AbortSignal.timeout(TIME_FOR_ONE_SOURCE)
    tell({ source: source.id, state: 'reading', seen: 0 })
    for await (const part of source.read(signal, start => keep.push(`${source.id}:${start}`))) {
      postings.push(...part)
      tell({ source: source.id, state: 'reading', seen: postings.length })
    }
    // A Source with no internship at all has changed or is broken. Keep the old Openings.
    if (postings.length === 0) throw new Error('the source gave no postings')
    const fresh = await save(db, source.id, readPostings(source.id, postings), keep)
    tell({ source: source.id, state: 'done', open: postings.length, fresh })
  } catch (cause) {
    error = cause instanceof Error ? cause.message : String(cause)
    console.error(`refresh ${source.id}: ${error}`)
    tell({ source: source.id, state: 'failed' })
  }
  await db.query(
    `update refreshes set reading_since = null, error = $2,
       read_at = case when $2::text is null then now() else read_at end
     where source = $1`,
    [source.id, error],
  )
}

/** Read each Source that is old enough, all at the same time. */
export async function refresh(db: Db, sources: Source[], tell: (step: Step) => void) {
  await db.query("delete from postings where gone_at < now() - interval '60 days'")
  await Promise.all(sources.map(source => readOne(db, source, tell)))
}
