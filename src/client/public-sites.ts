// Public sites that the browser asks directly. They get the name of the company, and nothing
// about the Student.
import { type Hirer, hirers, newestThread } from '../lib/hiring.ts'
import {
  bestOrg,
  type Found,
  fromHackerNews,
  fromIssues,
  fromReleases,
  topRepos,
} from '../lib/hook.ts'

const HACKER_NEWS = 'https://hn.algolia.com/api/v1'
const GITHUB = 'https://api.github.com'

async function ask(url: string, query: Record<string, string>): Promise<unknown> {
  const response = await fetch(`${url}?${new URLSearchParams(query)}`, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) throw new Error(`${response.status}`)
  return response.json()
}

/** Stories about the company, the newest first. */
export async function askHackerNews(company: string, site: string | null): Promise<Found[]> {
  const search = (query: string, field: 'title' | 'url') =>
    ask(`${HACKER_NEWS}/search_by_date`, {
      query,
      tags: 'story',
      hitsPerPage: '30',
      restrictSearchableAttributes: field,
    })
  const host = site && URL.canParse(site) ? new URL(site).host.replace(/^www\./, '') : null
  const answers = await Promise.all([
    search(company, 'title'),
    ...(host ? [search(host, 'url')] : []),
  ])
  const found = answers.flatMap(answer => fromHackerNews(answer, company, site))
  return [...new Map(found.map(hook => [hook.url, hook])).values()]
}

/** New releases and open issues of the company's public code. */
export async function askGitHub(company: string, known: string | null) {
  const org =
    known ??
    bestOrg(
      await ask(`${GITHUB}/search/users`, { q: `${company} type:org`, per_page: '5' }),
      company,
    )
  if (!org) return { org, found: [] }
  const repos = topRepos(
    await ask(`${GITHUB}/orgs/${encodeURIComponent(org)}/repos`, {
      sort: 'pushed',
      per_page: '30',
    }),
  )
  const [issues, ...releases] = await Promise.all([
    ask(`${GITHUB}/search/issues`, {
      q: `org:${org} is:issue is:open label:"good first issue","help wanted"`,
      sort: 'created',
      per_page: '5',
    }),
    ...repos.map(repo =>
      ask(`${GITHUB}/repos/${encodeURIComponent(org)}/${encodeURIComponent(repo)}/releases`, {
        per_page: '2',
      }),
    ),
  ])
  const found = repos.flatMap((repo, n) => fromReleases(releases[n], repo))
  return { org, found: [...found, ...fromIssues(issues)] }
}

/** The companies of the newest 'Who is hiring?' that take people from anywhere or from India. */
export async function askWhoIsHiring(): Promise<{ title: string; companies: Hirer[] } | null> {
  const thread = newestThread(
    await ask(`${HACKER_NEWS}/search_by_date`, {
      tags: 'story,author_whoishiring',
      hitsPerPage: '10',
    }),
  )
  if (!thread) return null
  const posts = await ask(`${HACKER_NEWS}/search`, {
    tags: `comment,story_${thread.id}`,
    hitsPerPage: '1000',
    attributesToRetrieve: 'comment_text,parent_id,objectID',
    attributesToHighlight: '',
  })
  return { title: thread.title, companies: hirers(posts, thread.id) }
}
