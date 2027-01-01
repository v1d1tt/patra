import { useEffect, useState } from 'preact/hooks'
import type { SharedList } from '../lib/opening.ts'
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
    .map(opening => ({ opening, verdict: judge(opening.facts, profile) }))
  const of = (answer: Answer) => judged.filter(({ verdict }) => verdict.answer === answer)
  // Open the first group that has something in it.
  const answer = chosen ?? (['take', 'ask', 'cannot'] as const).find(id => of(id).length) ?? 'take'
  const group = of(answer)
  const names = new Map(now.sources.map(({ id, name }) => [id, name]))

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
          <OpeningItem
            key={opening.id}
            opening={opening}
            verdict={verdict}
            sourceName={names.get(opening.source) ?? 'its page'}
          />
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

const stepText = (step: Step) => {
  if (step.state === 'reading') return step.seen ? `${step.seen} read` : 'opens'
  if (step.state === 'done') return `${step.fresh} new`
  return step.state === 'rests' ? 'read a short time ago' : 'did not answer'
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
    <div class="stack" aria-live="polite">
      <p>
        {now.openings.length} openings from {now.sources.map(({ name }) => name).join(', ')}.{' '}
        {last ? `Read ${ago(last)}.` : 'Not read yet.'}
        {othersRead && ' Somebody asked a moment ago, so the list fills now.'}
        {rests && state.is !== 'looking' && !othersRead && (
          <span class="quiet"> You can look again at {clock(next)}.</span>
        )}
      </p>
      {'steps' in state && (
        <ul class="steps">
          {now.sources.map(({ id, name }) => {
            const step = state.steps[id]
            return (
              <li key={id}>
                {name}: {step ? stepText(step) : 'waits'}
              </li>
            )
          })}
        </ul>
      )}
      {state.is === 'failed' && <p>The read stopped. Try again in a minute.</p>}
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
    </div>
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
