import { useState } from 'preact/hooks'
import YOUNG from '../data/companies.json'
import { type Found, HOOKS, type Hook, type HookKind } from '../lib/hook.ts'
import { MOST } from '../lib/vault.ts'
import { Pick } from './profile-line.tsx'
import { askGitHub, askHackerNews } from './public-sites.ts'
import { dayName } from './words.ts'

interface Props {
  company: string
  site: string | null
  now: Hook | null
  onUse: (hook: Hook) => void
}

/** Find the one thing that is true only for this company. */
export function HookFinder({ company, site, now, onUse }: Props) {
  const [kind, choose] = useState<HookKind>(now?.kind ?? 'bug')
  const { needs, example } = HOOKS[kind]
  return (
    <section class="part finder">
      <div>
        <h2>What do you know about {company} that nobody else writes to them?</h2>
        <form
          class="own"
          onSubmit={event => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            onUse({
              kind,
              fact: String(data.get('fact')).trim(),
              url: String(data.get('url')),
              on: new Date().toISOString().slice(0, 10),
            })
          }}
        >
          <p class="say">
            I start with{' '}
            <Pick
              label="Kind of Hook"
              value={kind}
              from={Object.entries(HOOKS).map(([id, { name }]) => [id, inSentence(name)] as const)}
              onPick={id => choose(id as HookKind)}
            />
            .
          </p>
          <p>{needs}</p>
          <p class="quiet">For example: {example}</p>
          <label class="field">
            <span>Say it in one sentence, without 'I am'</span>
            <textarea name="fact" required maxLength={300} defaultValue={now?.fact} rows={3} />
          </label>
          <label class="field">
            <span>The link that shows it</span>
            <input
              name="url"
              type="url"
              required
              pattern="https?://.+"
              maxLength={MOST.url}
              placeholder="https://"
              defaultValue={now?.url}
            />
          </label>
          <button type="submit" class="button">
            Use this Hook
          </button>
        </form>
      </div>
      <News company={company} site={site} onUse={onUse} />
    </section>
  )
}

/** 'A bug I found' inside a sentence is 'a bug I found'. */
const inSentence = (name: string) => name.charAt(0).toLowerCase() + name.slice(1)

type Search =
  { is: 'idle' | 'looking' } | { is: 'done'; org: string | null; found: Found[]; silent: string[] }

/** News of the company from public sites, and links to the places that a person must read. */
function News({ company, site, onUse }: Omit<Props, 'now'>) {
  const known = YOUNG.companies.find(({ name }) => name === company)?.github ?? null
  const [search, set] = useState<Search>({ is: 'idle' })
  const look = async (org: string | null) => {
    set({ is: 'looking' })
    const [github, hackerNews] = await Promise.allSettled([
      askGitHub(company, org),
      askHackerNews(company, site),
    ])
    const found = [
      ...(github.status === 'fulfilled' ? github.value.found : []),
      ...(hackerNews.status === 'fulfilled' ? hackerNews.value : []),
    ]
    set({
      is: 'done',
      org: github.status === 'fulfilled' ? github.value.org : org,
      found: found.sort((a, b) => (b.on ?? '').localeCompare(a.on ?? '')),
      silent: [
        ...(github.status === 'rejected' ? ['GitHub'] : []),
        ...(hackerNews.status === 'rejected' ? ['Hacker News'] : []),
      ],
    })
  }
  const words = encodeURIComponent(company)
  return (
    <aside class="stack" aria-live="polite">
      <h3>Look for their news</h3>
      {search.is !== 'done' && (
        <>
          <p>GitHub and Hacker News get the name of the company, and nothing about you.</p>
          <button
            type="button"
            class="button"
            disabled={search.is === 'looking'}
            onClick={() => look(known)}
          >
            {search.is === 'looking' ? 'Looking' : 'Look for news'}
          </button>
        </>
      )}
      {search.is === 'done' && (
        <>
          {search.silent.length > 0 && (
            <p>
              {search.silent.join(' and ')} did not answer. They allow a few questions an hour. Try
              again later.
            </p>
          )}
          {search.found.length === 0 && <p>Nothing of the last year was found.</p>}
          <ul class="found">
            {search.found.map(({ from, ...hook }) => (
              <li key={hook.url}>
                <p>
                  <a href={hook.url} target="_blank" rel="noopener">
                    {hook.fact}
                  </a>
                </p>
                <p class="quiet small">
                  {from}
                  {hook.on && `, ${dayName(hook.on)} ${hook.on.slice(0, 4)}`}.{' '}
                  <button type="button" class="act" onClick={() => onUse(hook)}>
                    Use it
                  </button>
                </p>
              </li>
            ))}
          </ul>
          <form
            class="org"
            onSubmit={event => {
              event.preventDefault()
              look(String(new FormData(event.currentTarget).get('org')))
            }}
          >
            <label class="field">
              <span>Their name on GitHub</span>
              <input
                name="org"
                required
                pattern="[A-Za-z0-9\-]{1,39}"
                defaultValue={search.org ?? ''}
              />
            </label>
            <button type="submit" class="act">
              Look again
            </button>
          </form>
        </>
      )}
      <p>The best ones are not in a list. Read them yourself:</p>
      <ul class="links">
        {site && (
          <li>
            <a href={site} target="_blank" rel="noopener">
              Their site, blog and docs
            </a>
          </li>
        )}
        <li>
          <a
            href={`https://www.linkedin.com/search/results/content/?keywords=${words}`}
            target="_blank"
            rel="noopener"
          >
            Posts on LinkedIn
          </a>
        </li>
        <li>
          <a
            href={`https://www.youtube.com/results?search_query=${words}%20founder`}
            target="_blank"
            rel="noopener"
          >
            Talks on YouTube
          </a>
        </li>
        <li>
          <a href={`https://news.google.com/search?q=${words}`} target="_blank" rel="noopener">
            News
          </a>
        </li>
      </ul>
    </aside>
  )
}
