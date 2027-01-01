import { useEffect, useState } from 'preact/hooks'
import type { SharedList, SourceState } from '../lib/opening.ts'
import { WORK, type Work } from '../lib/opening.ts'
import { type Answer, judge } from '../lib/verdict.ts'
import type { Step } from '../server/refresh.ts'
import './find.css'
import { OpeningItem } from './opening-item.tsx'
import { ProfileLine } from './profile-line.tsx'
import { list, loadList, look, lookAgain } from './shared-list.ts'
import { changeProfile, vault } from './vault.ts'
import { ago, clock } from './words.ts'

const PART = 25

/** The three groups, in the order of use. */
const GROUPS: Record<Answer, string> = { take: 'You can', ask: 'Ask first', cannot: 'You cannot' }

/** Find: the Openings of the Shared List, with the Verdict for this Student. */
export default function Find() {
  useEffect(() => {
    loadList()
  }, [])
  const state = list.value
  return (
    <div class="find">
      <h1 class="hidden">Internships</h1>
      <ProfileLine />
      <div class="split">
        <section aria-label="Openings">
          {state.is === 'loading' && <p>The list loads.</p>}
          {state.is === 'failed' && (
            <p>
              The list did not load.{' '}
              <button type="button" class="act" onClick={() => loadList()}>
                Try again
              </button>
            </p>
          )}
          {state.is === 'ready' && <Openings now={state.now} />}
        </section>
        <aside class="stack">
          <Look now={state.is === 'ready' ? state.now : null} />
          <Kinds />
        </aside>
      </div>
    </div>
  )
}

function Openings({ now }: { now: SharedList }) {
  const [chosen, choose] = useState<Answer | null>(null)
  const [shown, show] = useState(PART)
  const { profile } = vault.value
  const judged = now.openings
    .filter(({ work }) => work.some(kind => profile.work.includes(kind)))
    .map(opening => ({
      opening,
      verdict: judge(opening.facts, profile, new Date(), opening.read),
    }))
  const of = (answer: Answer) => judged.filter(({ verdict }) => verdict.answer === answer)
  // Open the first group that has something in it.
  const answer = chosen ?? (['take', 'ask', 'cannot'] as const).find(id => of(id).length) ?? 'take'
  const group = of(answer)

  if (now.openings.length === 0) {
    const reading = now.sources.some(source => source.reading)
    return <p>{reading ? 'The first read runs now.' : 'The list is empty. Look for openings.'}</p>
  }
  return (
    <>
      <fieldset class="choices">
        <legend class="hidden">Show</legend>
        {(Object.keys(GROUPS) as Answer[]).map(id => (
          <label key={id}>
            <input
              type="radio"
              name="answer"
              checked={id === answer}
              onChange={() => {
                choose(id)
                show(PART)
              }}
            />
            {GROUPS[id]} <span class="quiet">{of(id).length}</span>
          </label>
        ))}
      </fieldset>
      {group.length === 0 && <p class="items">No opening in this group now.</p>}
      <ul class="items">
        {group.slice(0, shown).map(({ opening, verdict }) => (
          <OpeningItem key={opening.id} opening={opening} verdict={verdict} />
        ))}
      </ul>
      {group.length > shown && (
        <button type="button" class="button more" onClick={() => show(shown + PART)}>
          Show {Math.min(PART, group.length - shown)} more
        </button>
      )}
    </>
  )
}

/** 'Lever and Ashby' */
const names = new Intl.ListFormat('en')

/** One sentence for the state of all Sources while they are read. */
function progress(steps: Step[], sources: number): string {
  const done = steps.filter(step => step.state !== 'reading').length
  const postings = steps.reduce(
    (sum, step) => sum + (step.state === 'reading' ? step.seen : 'open' in step ? step.open : 0),
    0,
  )
  return `Read ${done} of ${sources} sources, ${postings} postings.`
}

/** What the read brought. */
function outcome({ sources, openings }: SharedList, steps: Step[], had: ReadonlySet<string>) {
  const fresh = openings.filter(({ id }) => !had.has(id)).length
  const silent = sources
    .filter(({ id }) => steps.some(step => step.source === id && step.state === 'failed'))
    .map(({ name }) => name)
  const news = `${fresh} new ${fresh === 1 ? 'opening' : 'openings'}.`
  if (silent.length === 0) return news
  const their = silent.length === 1 ? 'its' : 'their'
  return `${news} ${names.format(silent)} did not answer, ${their} old openings stay.`
}

/** When the Sources were read, and the button that reads them again. */
function Look({ now }: { now: SharedList | null }) {
  const state = look.value
  if (!now) return null
  const times = now.sources.flatMap(({ readAt }) => readAt ?? []).sort()
  const next = now.sources.map(({ nextAt }) => nextAt ?? '').sort()[0] ?? ''
  const rests = next > new Date().toISOString()
  const last = times.at(-1)
  const othersRead = state.is !== 'looking' && now.sources.some(({ reading }) => reading)
  return (
    <div class="stack">
      <p>
        {now.openings.length} openings from {now.sources.length} sources.{' '}
        {last ? `Read ${ago(last)}.` : 'Not read yet.'}
        {othersRead && ' Somebody asked a moment ago, so the list fills now.'}
        {rests && state.is !== 'looking' && !othersRead && (
          <span class="quiet"> You can look again at {clock(next)}.</span>
        )}
      </p>
      <p aria-live="polite">
        {state.is === 'looking' && progress(Object.values(state.steps), now.sources.length)}
        {state.is === 'done' && outcome(now, Object.values(state.steps), state.had)}
        {state.is === 'failed' && 'The read stopped. Try again in a minute.'}
      </p>
      {(!rests || state.is === 'looking') && (
        <button
          type="button"
          class="button"
          disabled={state.is === 'looking'}
          onClick={() => lookAgain()}
        >
          {state.is === 'looking' ? 'Looking' : 'Look for new openings'}
        </button>
      )}
      <Sources sources={now.sources} />
    </div>
  )
}

/** Where the Openings come from, and the credit that some licenses ask for. */
function Sources({ sources }: { sources: SourceState[] }) {
  return (
    <details class="sources small">
      <summary>Sources</summary>
      <p>From a list, Patra takes only the rows that a student in India may reach.</p>
      <ul>
        {sources.map(({ id, name, home, license, readAt }) => (
          <li key={id}>
            <a href={home} target="_blank" rel="noopener">
              {name}
            </a>
            . {readAt ? `Read ${ago(readAt)}.` : 'Not read yet.'}
            {license && (
              <>
                {' '}
                Data license:{' '}
                <a href={license.url} target="_blank" rel="noopener">
                  {license.name}
                </a>
                .
              </>
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}

/** The kinds of work that the Student wants to see. */
function Kinds() {
  const { work } = vault.value.profile
  const turn = (kind: Work, on: boolean) =>
    changeProfile({ work: on ? [...work, kind] : work.filter(other => other !== kind) })
  return (
    <fieldset class="kinds">
      <legend class="hidden">Kinds of work</legend>
      {(Object.keys(WORK) as Work[]).map(kind => (
        <label key={kind}>
          <input
            type="checkbox"
            checked={work.includes(kind)}
            onChange={event => turn(kind, event.currentTarget.checked)}
          />
          {WORK[kind]}
        </label>
      ))}
    </fieldset>
  )
}
