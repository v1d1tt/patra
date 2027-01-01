/** The kinds of Hook. The first five come from the Student's own work, and nobody else has them. */
export const HOOKS = {
  bug: {
    name: 'A bug I found',
    needs:
      'You need the steps that show it again, tried today. Report a security fault in private.',
    example: "A search for 'rate limit' in the Quillbase docs shows the 2024 page first.",
  },
  number: {
    name: 'A number I measured',
    needs: 'You need a public page or API, the way you measured it, and the result.',
    example: 'I asked your public demo 40 real questions. 9 answers used the wrong docs.',
  },
  fix: {
    name: 'A fix I sent',
    needs: 'You need a pull request in a project that takes outside work. Read its rules first.',
    example: 'I sent a 12-line fix for the filter bug in quillbase-js. It has a test.',
  },
  built: {
    name: 'Something I built on their API',
    needs: 'You need a demo that opens without a login, and one thing that you learned.',
    example: 'I built an editor panel on the Quillbase API. Its last page repeats one item.',
  },
  story: {
    name: 'My real use of their product',
    needs: 'You need a real task that you did with it, and the place where you got stuck.',
    example: 'I moved my course notes to Quillbase and got stuck on 80 Markdown files.',
  },
  launch: {
    name: 'Their news, and my work next to it',
    needs: 'You need news of the last 2 weeks, and something close to it that you made.',
    example: 'You shipped answers in Slack on Tuesday. I made the same for my college club.',
  },
  call: {
    name: 'An answer to their public post',
    needs: 'You need the exact post and your answer to it. Be fast.',
    example: 'You asked how teams test their answers. I use 25 fixed questions.',
  },
  person: {
    name: 'A person we both know',
    needs: 'You need a person who said yes to being named.',
    example: 'Arjun from your open source channel said that you own search.',
  },
} as const
export type HookKind = keyof typeof HOOKS

/** One thing about a company that is true only for that company. */
export interface Hook {
  kind: HookKind
  /** One sentence. It becomes the first sentence of the Letter. */
  fact: string
  url: string
  on: string | null
}

/** A Hook that a public site gave, before the Student takes it. */
export interface Found extends Hook {
  from: string
}

const YEAR = 365 * 24 * 60 * 60 * 1000
const day = (time: unknown) => (typeof time === 'string' ? time.slice(0, 10) : null)
const recent = (time: unknown, now: number) =>
  typeof time === 'string' && now - Date.parse(time) < YEAR
const safe = (url: unknown) => (typeof url === 'string' && url.startsWith('https://') ? url : null)
const list = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value : [])

const exact = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** A text names a company when the name stands in it as a whole word. */
export function names(text: string, company: string): boolean {
  const plain = exact(company)
  return (
    company !== '' && new RegExp(`(^|[^\\p{L}\\p{N}])${plain}($|[^\\p{L}\\p{N}])`, 'iu').test(text)
  )
}

const hostOf = (url: unknown) =>
  typeof url === 'string' && URL.canParse(url) ? new URL(url).host.replace(/^www\./, '') : null

/**
 * Stories on Hacker News about the company. The answer comes from hn.algolia.com. A story on the
 * company's own site counts always. A short name such as 'Port' is no proof on its own, and no
 * more is a common word such as 'Cardboard': some title then has it in small letters. For these,
 * only a title that presents the company counts, such as 'Launch HN: Port (YC S26)'.
 */
export function fromHackerNews(
  answer: unknown,
  company: string,
  site: string | null,
  now = Date.now(),
): Found[] {
  const own = hostOf(site)
  const hits = list((answer as { hits?: unknown } | null)?.hits)
  const isWord = hits.some(hit => String(hit.title ?? '').includes(company.toLowerCase()))
  const isWeak =
    (own !== null && company.length <= 4) || (isWord && company !== company.toLowerCase())
  const presents = new RegExp(`^(Show|Launch) HN: ${exact(company)}( ?[(,:\u2013\u2014]| -|$)`, 'i')
  return hits.flatMap(hit => {
    const title = String(hit.title ?? '')
    const isTheirs = own !== null && hostOf(hit.url) === own
    const isNamed = company !== '' && (isWeak ? presents.test(title) : names(title, company))
    if (!(isTheirs || isNamed) || !recent(hit.created_at, now)) return []
    const url = `https://news.ycombinator.com/item?id=${encodeURIComponent(String(hit.objectID))}`
    return [{ kind: 'launch', fact: title, url, on: day(hit.created_at), from: 'Hacker News' }]
  })
}

/** What companies add to their name when the name alone is taken. */
const ADDED = /^(ai|hq|labs?|inc|dev|io|app|co|tech|team|oss|so|com)?$/

/** The GitHub name of the company, or null. 'stackrox' is not Rox. The Student can correct it. */
export function bestOrg(answer: unknown, company: string): string | null {
  const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '')
  const name = plain(company)
  const fits = list((answer as { items?: unknown } | null)?.items)
    .map(item => String(item.login))
    .filter(login => plain(login).startsWith(name) && ADDED.test(plain(login).slice(name.length)))
  return (name && (fits.find(login => plain(login) === name) ?? fits[0])) || null
}

/** The three best known repositories that the company works on now. */
export function topRepos(answer: unknown): string[] {
  return list(answer)
    .filter(repo => !repo.fork && !repo.archived)
    .sort((a, b) => Number(b.stargazers_count) - Number(a.stargazers_count))
    .slice(0, 3)
    .map(repo => String(repo.name))
}

/** Releases of one repository. The answer comes from api.github.com. */
export function fromReleases(answer: unknown, repo: string, now = Date.now()): Found[] {
  return list(answer).flatMap(release => {
    const url = safe(release.html_url)
    if (!url || release.draft === true || !recent(release.published_at, now)) return []
    const name = String(release.name || release.tag_name || '')
    const fact = `You released ${name.includes(repo) ? name : `${repo} ${name}`}`.trim()
    return [{ kind: 'launch', fact, url, on: day(release.published_at), from: 'GitHub releases' }]
  })
}

/** Open issues that ask for help. The answer comes from api.github.com. */
export function fromIssues(answer: unknown, now = Date.now()): Found[] {
  return list((answer as { items?: unknown } | null)?.items).flatMap(issue => {
    const url = safe(issue.html_url)
    if (!url || !recent(issue.created_at, now)) return []
    const repo = url.split('/')[4] ?? ''
    const fact = `Your open issue in ${repo}: ${String(issue.title ?? '')}`
    return [{ kind: 'fix', fact, url, on: day(issue.created_at), from: 'GitHub issues' }]
  })
}
