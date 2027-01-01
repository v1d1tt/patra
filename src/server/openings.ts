import type { Opening, SharedList, SourceState } from '../lib/opening.ts'
import type { Db } from './db.ts'
import type { Source } from './sources/source.ts'

/** The Shared List: what the Sources had on the last read, without old and closed Openings. */
export async function sharedList(db: Db, sources: Source[]): Promise<SharedList> {
  const [openings, states] = await Promise.all([
    db.query<Opening>(
      `select id, title, company, company_url as "companyUrl", url, source, work, facts,
         posted_on::text as "postedOn", closes_on::text as "closesOn"
       from postings
       where gone_at is null
         and (closes_on is null or closes_on >= current_date)
         -- Nobody asked for a month: do not show such an Opening as open.
         and last_seen > now() - interval '30 days'
       order by posted_on desc nulls last, id`,
    ),
    db.query<{ source: string; readAt: string | null; nextAt: string; reading: boolean }>(
      `select source,
         reading_since is not null and reading_since > now() - interval '5 minutes' as reading,
         to_char(read_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "readAt",
         to_char((tried_at + case when error is null then interval '4 hours'
           else interval '10 minutes' end) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
           as "nextAt"
       from refreshes`,
    ),
  ])
  return {
    openings,
    sources: sources.map(({ id, name, home }): SourceState => {
      const {
        readAt = null,
        nextAt = null,
        reading = false,
      } = states.find(({ source }) => source === id) ?? {}
      return { id, name, home, readAt, nextAt, reading }
    }),
  }
}
