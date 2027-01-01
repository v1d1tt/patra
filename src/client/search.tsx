import { useEffect, useRef, useState } from 'preact/hooks'
import type { BoardNames } from '../lib/boards.ts'
import { linkIn } from '../lib/found.ts'
import { linkOf } from '../lib/same.ts'
import { dollars, forbidsBots, MOST_STEPS, question, type Result } from '../lib/search.ts'
import './check.css'
import { FoundView } from './found-view.tsx'
import type { Reading } from './posting.ts'
import { ProfileLine } from './profile-line.tsx'
import { list, loadList } from './shared-list.ts'
import {
  type AgentEnd,
  forgetKey,
  inWords,
  saveKey,
  search,
  startAgent,
  tinyfishKey,
} from './tinyfish.ts'
import { vault } from './vault.ts'

/** Search: openings that are in no Source, with the Student's own TinyFish key. */
export default function Search({ names }: { names: BoardNames }) {
  const [site, setSite] = useState('')
  const agent = useRef<HTMLElement>(null)
  useEffect(() => {
    loadList()
  }, [])
  const useAgent = (address: string) => {
    setSite(address)
    agent.current?.scrollIntoView()
    agent.current?.querySelector('input')?.focus({ preventScroll: true })
  }
  return (
    <div class="search">
      <h1>Search the web</h1>
      <p>
        For openings that Patra does not have. The search runs with your own TinyFish key. The key
        stays in this browser and goes only to TinyFish.
      </p>
      <Key />
      {tinyfishKey.value && (
        <>
          <ProfileLine />
          <Results names={names} onAgent={useAgent} />
        </>
      )}
      <section ref={agent} class="agent">
        <Agent site={site} onSite={setSite} />
      </section>
    </div>
  )
}

function Key() {
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const saved = tinyfishKey.value !== ''

  function save(event: Event) {
    event.preventDefault()
    if (!saveKey(text)) return setStatus('This is not a key. Copy the whole key and paste it.')
    setText('')
    setStatus('')
  }

  function forget() {
    forgetKey()
    setStatus('Patra removed the key from this browser.')
  }

  return (
    <div class="stack">
      <p class="status" aria-live="polite">
        {status || (saved && 'Your TinyFish key is saved in this browser.')}
      </p>
      {saved ? (
        <button type="button" class="act" onClick={forget}>
          Forget the key
        </button>
      ) : (
        <form class="stack" onSubmit={save}>
          <label class="field">
            <span>Your TinyFish key</span>
            <input
              type="password"
              name="tinyfish-key"
              required
              autocomplete="off"
              spellcheck={false}
              value={text}
              onInput={event => setText(event.currentTarget.value)}
            />
          </label>
          <p class="small">
            Get a key at{' '}
            <a href="https://agent.tinyfish.ai/api-keys" target="_blank" rel="noopener noreferrer">
              agent.tinyfish.ai/api-keys
            </a>
            . On the free plan, Search and Fetch cost nothing up to a daily limit.
          </p>
          <button type="submit" class="button">
            Save the key
          </button>
        </form>
      )}
    </div>
  )
}

/** The links of the Shared List, so that a result that Patra has already is not shown. */
function known(): ReadonlySet<string> {
  const state = list.value
  return new Set(state.is === 'ready' ? state.now.openings.map(({ url }) => linkOf(url)) : [])
}

function Results({ names, onAgent }: { names: BoardNames; onAgent(address: string): void }) {
  const [words, setWords] = useState('')
  /** The question as the Student changed it. `null`: Patra still makes it. */
  const [changed, setChanged] = useState<string | null>(null)
  const [results, setResults] = useState<Result[]>([])
  const [chosen, setChosen] = useState<string[]>([])
  const [pages, setPages] = useState<{ url: string; reading: Reading }[]>([])
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const { profile } = vault.value
  const asked = changed ?? question(profile, words)
  const had = known()
  const fresh = results.filter(({ url }) => !had.has(linkOf(url)))

  async function run(event: Event) {
    event.preventDefault()
    setBusy(true)
    setStatus('Searching.')
    setResults([])
    setChosen([])
    setPages([])
    try {
      const found = await search(asked, profile.home)
      setResults(found)
      const left = found.filter(({ url }) => !known().has(linkOf(url))).length
      const dropped = found.length - left
      setStatus(
        `${left} ${left === 1 ? 'result' : 'results'}.${
          dropped ? ` ${dropped} more in the list of Patra already, so not shown.` : ''
        }`,
      )
    } catch (cause) {
      setStatus(inWords(cause))
    }
    setBusy(false)
  }

  async function read() {
    setBusy(true)
    setPages([])
    try {
      const { readLink } = await import('./posting.ts')
      for (const [at, url] of chosen.entries()) {
        setStatus(`Reading page ${at + 1} of ${chosen.length}.`)
        const reading = await readLink(url, 'into the page Check a posting', names)
        setPages(before => [...before, { url, reading }])
      }
      setStatus(`Read ${chosen.length} ${chosen.length === 1 ? 'page' : 'pages'}. See below.`)
    } catch {
      setStatus('The pages were not read. Try again.')
    }
    setBusy(false)
  }

  const choose = (url: string, on: boolean) =>
    setChosen(on ? [...chosen, url] : chosen.filter(other => other !== url))

  return (
    <>
      <form class="stack" onSubmit={run}>
        <label class="field">
          <span>Your words</span>
          <input
            name="words"
            maxLength={200}
            placeholder="robotics, React, a city"
            value={words}
            onInput={event => {
              setWords(event.currentTarget.value)
              setChanged(null)
            }}
          />
        </label>
        <label class="field">
          <span>The question that goes to TinyFish. You can change it.</span>
          <textarea
            name="question"
            rows={2}
            required
            maxLength={400}
            value={asked}
            onInput={event => setChanged(event.currentTarget.value)}
          />
        </label>
        <button type="submit" class="button" disabled={busy}>
          Search
        </button>
      </form>
      <p class="status" aria-live="polite">
        {status}
      </p>
      {fresh.length > 0 && (
        <>
          <ul class="results">
            {fresh.map(({ url, title, site_name, snippet }) => (
              <li class="result" key={url}>
                <h2 class="name">
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {title}
                  </a>
                </h2>
                <p class="quiet">{site_name || new URL(url).hostname}</p>
                {snippet && <p>{snippet}</p>}
                {forbidsBots(url) ? (
                  <p class="small">This site does not let a tool read it. Open it yourself.</p>
                ) : (
                  <p class="acts">
                    <label class="choose">
                      <input
                        type="checkbox"
                        checked={chosen.includes(url)}
                        onChange={event => choose(url, event.currentTarget.checked)}
                      />
                      Read this page <span class="hidden">: {title}</span>
                    </label>
                    <button type="button" class="act" onClick={() => onAgent(url)}>
                      Use the agent here <span class="hidden">: {title}</span>
                    </button>
                  </p>
                )}
              </li>
            ))}
          </ul>
          <button type="button" class="button" disabled={busy || !chosen.length} onClick={read}>
            Read these pages
          </button>
        </>
      )}
      {pages.map(({ url, reading }) =>
        'found' in reading ? (
          <FoundView key={url} found={reading.found} />
        ) : (
          <p key={url}>
            <a href={url} target="_blank" rel="noopener noreferrer">
              {url}
            </a>
            : {reading.sorry}
          </p>
        ),
      )}
    </>
  )
}

/** The Paid Step. Nothing starts before a press on the button that names the highest price. */
function Agent({ site, onSite }: { site: string; onSite(site: string): void }) {
  const [run, setRun] = useState<ReturnType<typeof startAgent> | null>(null)
  const [steps, setSteps] = useState<string[]>([])
  const [end, setEnd] = useState<AgentEnd | null>(null)
  const [status, setStatus] = useState('')
  if (!tinyfishKey.value && !run && !end) return null

  async function start() {
    const address = linkIn(site)
    if (!address) return setStatus('Give the full address of one site, with https://.')
    if (forbidsBots(address)) {
      return setStatus('This site does not let a tool read it. Open it yourself.')
    }
    setSteps([])
    setEnd(null)
    setStatus('The agent runs.')
    const next = startAgent(address, step => setSteps(before => [...before, step]))
    setRun(next)
    const last = await next.end
    setEnd(last)
    setRun(null)
    setStatus(`${last.text} ${last.cost}`)
  }

  async function stop() {
    setStatus('Stopping the run.')
    if (await run?.stop()) return
    setStatus(
      `TinyFish did not take the stop. Stop the run at agent.tinyfish.ai/runs. It ends after at most ${MOST_STEPS} steps.`,
    )
  }

  return (
    <div class="stack paid">
      <h2>Let the agent look on this site</h2>
      <p>
        Some sites show their openings only after clicks. The TinyFish agent can click and read
        there. It does not sign in and does not send a form. TinyFish asks money for each step.
      </p>
      <p>
        A limit on steps needs the free beta program of TinyFish. Join it once at{' '}
        <a href="https://agent.tinyfish.ai/beta" target="_blank" rel="noopener noreferrer">
          agent.tinyfish.ai/beta
        </a>
        .
      </p>
      {/* No form here: the Enter key in the field must not start a run that costs money. */}
      <label class="field">
        <span>The address of one site</span>
        <input
          type="url"
          name="site"
          maxLength={2000}
          placeholder="https://"
          autocomplete="off"
          readOnly={run !== null}
          value={site}
          onInput={event => onSite(event.currentTarget.value)}
        />
      </label>
      <p class="small">
        At most {MOST_STEPS} steps, at {dollars(1)} a step.
      </p>
      {run ? (
        <button type="button" class="button" onClick={stop}>
          Stop
        </button>
      ) : (
        <button type="button" class="button" disabled={!tinyfishKey.value} onClick={start}>
          Spend at most {dollars(MOST_STEPS)}
        </button>
      )}
      <p class="status" aria-live="polite">
        {status}
      </p>
      {steps.length > 0 && (
        <ol class="steps" aria-label="Steps of the agent" aria-live="polite">
          {steps.map((step, at) => (
            <li key={at}>{step}</li>
          ))}
        </ol>
      )}
      {end?.found.map((found, at) => (
        <FoundView key={at} found={found} />
      ))}
    </div>
  )
}
