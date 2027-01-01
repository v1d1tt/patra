import { useLayoutEffect, useState } from 'preact/hooks'
import { datesOf, googleLink, icsFile } from '../lib/calendar.ts'
import {
  afterDone,
  afterState,
  type Due,
  dayOf,
  dueSteps,
  edited,
  type Step,
} from '../lib/next-step.ts'
import { type Application, MOST, STATES, type State } from '../lib/vault.ts'
import { Pick } from './profile-line.tsx'
import { saveFile } from './save-file.ts'
import './track.css'
import { changeApplication, ifKept, removeApplication, restore, vault } from './vault.ts'
import { dayName } from './words.ts'

/** The id of an element for one Application. A URL can hold spaces, an element id cannot. */
const mark = (part: string, { id }: Application) => `${part}-${encodeURIComponent(id)}`

const when = (on: string, today: string) => {
  if (on === today) return 'Today'
  return on < today ? `Late since ${dayName(on)}` : dayName(on)
}
const nextWords = (next: Step | null) =>
  next ? ` Next step on ${dayName(next.on)}: ${next.what}.` : ''

const order = (a: Application, b: Application) =>
  (a.closesOn ?? '9').localeCompare(b.closesOn ?? '9') ||
  a.company.localeCompare(b.company) ||
  a.title.localeCompare(b.title) ||
  a.id.localeCompare(b.id)

interface Talk {
  /** Show the result of a change in words. */
  say: (words: string) => void
  /** Move the keyboard to an element after the change is on the page. */
  focus: (id: string) => void
}

/** Track: what the Student acts on, and how far it is. */
export default function Track() {
  const { applications } = vault.value
  const [removed, setRemoved] = useState<Application[]>([])
  const [said, say] = useState('')
  // A new object for each wish, so that the same element can be wanted twice.
  const [wanted, want] = useState({ id: '' })
  useLayoutEffect(() => {
    document.getElementById(wanted.id)?.focus()
  }, [wanted])
  const focus = (id: string) => want({ id })

  const today = dayOf(new Date())
  const due = dueSteps(applications, today)
  const dates = datesOf(applications)
  // A removed one keeps its place, with 'Undo'.
  const gone = removed.filter(one => !applications.some(other => other.id === one.id))
  const all = [...applications, ...gone].sort(order)

  if (all.length === 0) {
    return (
      <p>
        Nothing here yet. <a href="/find">Find an opening</a> and choose 'Track it'.
      </p>
    )
  }

  const done = (one: Due) => {
    const progress = afterDone(one, today)
    changeApplication(one.id, progress)
    const state =
      progress.state === one.state ? '' : ` ${one.title} is now '${STATES[progress.state]}'.`
    say(`Done.${state}${nextWords(progress.next)}`)
    focus('due')
  }
  const move = (one: Application, state: State) => {
    const progress = afterState(one, state, today)
    changeApplication(one.id, progress)
    const closed = state === 'closed'
    say(`${one.title} is now '${STATES[state]}'.${closed ? '' : nextWords(progress.next)}`)
    // The closed group is folded, so the keyboard goes to its name.
    focus(closed ? 'closed' : mark('state', one))
  }
  const remove = (one: Application) => {
    removeApplication(one.id)
    setRemoved([...gone, one])
    say(`${one.title} is removed.`)
    focus(mark('undo', one))
  }
  const undo = (one: Application) => {
    restore(one)
    setRemoved(gone.filter(other => other.id !== one.id))
    say(`${one.title} is back.`)
    focus(mark('remove', one))
  }
  const toCalendar = () => {
    saveFile('patra.ics', 'text/calendar;charset=utf-8', icsFile(dates, new Date()))
    const count = dates.length === 1 ? '1 date' : `${dates.length} dates`
    say(`Saved patra.ics with ${count}. Open it to add them to your calendar.`)
  }

  return (
    <div class="track">
      <section>
        <h2 id="due" tabIndex={-1}>
          This week
        </h2>
        {due.length === 0 && <p>No step is late or due in the next 7 days.</p>}
        <ul class="due">
          {due.map((one, at) => (
            <li key={one.id}>
              <p class="what">
                {/* The one yellow mark: the next thing to do. */}
                <span class={at === 0 ? 'take' : undefined}>{one.next.what}</span>
              </p>
              <p class="quiet">
                {when(one.next.on, today)}. {one.title}, {one.company}
              </p>
              <p class="acts">
                <button
                  type="button"
                  class="act"
                  aria-label={`Done: ${one.next.what}, ${one.title}, ${one.company}`}
                  onClick={() => done(one)}
                >
                  Done
                </button>
                <GoogleLink one={one} />
              </p>
            </li>
          ))}
        </ul>
      </section>
      {dates.length > 0 && (
        <p>
          <button type="button" class="button" onClick={toCalendar}>
            Put all dates in a calendar file
          </button>
        </p>
      )}
      {(Object.keys(STATES) as State[]).map(state => {
        const group = all.filter(one => one.state === state)
        if (group.length === 0) return null
        const list = (
          <ul class="items">
            {group.map(one =>
              gone.includes(one) ? (
                <li key={one.id}>
                  <p>
                    You removed {one.title}, {one.company}.{' '}
                    <button
                      type="button"
                      class="act"
                      id={mark('undo', one)}
                      aria-label={`Undo: remove ${one.title}, ${one.company}`}
                      onClick={() => undo(one)}
                    >
                      Undo
                    </button>
                  </p>
                </li>
              ) : (
                <Item
                  key={one.id}
                  one={one}
                  today={today}
                  say={say}
                  focus={focus}
                  onMove={next => move(one, next)}
                  onRemove={() => remove(one)}
                />
              ),
            )}
          </ul>
        )
        return state === 'closed' ? (
          <details key={state}>
            <summary id="closed">
              {STATES[state]} ({group.length - gone.filter(one => one.state === state).length})
            </summary>
            {list}
          </details>
        ) : (
          <section key={state}>
            <h2>{STATES[state]}</h2>
            {list}
          </section>
        )
      })}
      <p class="said" role="status">
        {said}
      </p>
    </div>
  )
}

/** A link that opens the step as a new event. The words go to Google only on a click. */
function GoogleLink({ one }: { one: Application }) {
  const date = datesOf([one]).find(({ uid }) => uid.startsWith('step:'))
  if (!date) return null
  return (
    <a
      href={googleLink(date)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Add to Google Calendar: ${date.title}`}
    >
      Add to Google Calendar
    </a>
  )
}

interface ItemProps extends Talk {
  one: Application
  today: string
  onMove: (state: State) => void
  onRemove: () => void
}

function Item({ one, today, say, focus, onMove, onRemove }: ItemProps) {
  const { title, company, url, state, closesOn, notes, kind } = one
  // An empty field for each Application makes the list long, so it opens on a press.
  const [opened, open] = useState(false)
  return (
    <li>
      <h3 class="name">{title}</h3>
      <p class="quiet">
        {company}
        {closesOn && `. Closes on ${dayName(closesOn)}`}
      </p>
      {state !== 'closed' && <NextStep one={one} today={today} say={say} focus={focus} />}
      {opened || notes ? (
        <label class="field notes">
          <span>Notes</span>
          <textarea
            id={mark('notes', one)}
            rows={2}
            maxLength={MOST.notes}
            value={notes}
            aria-label={`Notes for ${title}, ${company}`}
            // The field stays when the Student takes all the text out.
            onFocus={() => open(true)}
            onInput={event => changeApplication(one.id, { notes: event.currentTarget.value })}
            onChange={() => say(ifKept('Your notes are saved in this browser.'))}
          />
        </label>
      ) : (
        <p class="notes">
          <button
            type="button"
            class="act"
            aria-label={`Add a note for ${title}, ${company}`}
            onClick={() => {
              open(true)
              focus(mark('notes', one))
            }}
          >
            Add a note
          </button>
        </p>
      )}
      <p class="acts">
        <span>
          State{' '}
          <Pick
            id={mark('state', one)}
            label={`State of ${title}, ${company}`}
            value={state}
            from={Object.entries(STATES)}
            onPick={next => onMove(next as State)}
          />
        </span>
        <a href={url} target="_blank" rel="noopener">
          {kind === 'internship' ? 'Open the posting' : 'Open the page'}
        </a>
        <button
          type="button"
          class="act"
          id={mark('remove', one)}
          aria-label={`Remove ${title}, ${company}`}
          onClick={onRemove}
        >
          Remove
        </button>
      </p>
    </li>
  )
}

/** The next step of one Application. The Student can change its words and its day. */
function NextStep({ one, today, say, focus }: Talk & { one: Application; today: string }) {
  const [draft, edit] = useState<{ what: string; on: string } | null>(null)
  const { next, title, company } = one
  const close = () => {
    edit(null)
    focus(mark('change', one))
  }

  if (draft) {
    return (
      <form
        class="step stack"
        onSubmit={event => {
          event.preventDefault()
          const step = edited(next, draft.on, draft.what)
          changeApplication(one.id, { next: step })
          say(step ? `The step is saved.${nextWords(step)}` : 'The step is removed.')
          close()
        }}
      >
        <label class="field">
          <span>What to do. Leave it empty to remove the step.</span>
          <input
            maxLength={MOST.step}
            value={draft.what}
            onInput={event => edit({ ...draft, what: event.currentTarget.value })}
          />
        </label>
        <label class="field">
          <span>On which day</span>
          <input
            type="date"
            required
            min="2000-01-01"
            max="2999-12-31"
            value={draft.on}
            onInput={event => edit({ ...draft, on: event.currentTarget.value })}
          />
        </label>
        <p class="acts">
          <button type="submit" class="button">
            Save the step
          </button>
          <button type="button" class="act" onClick={close}>
            Cancel
          </button>
        </p>
      </form>
    )
  }
  return (
    <p class="acts step">
      {next && (
        <span>
          Next: <strong>{next.what}</strong>. {when(next.on, today)}.
        </span>
      )}
      <button
        type="button"
        class="act"
        id={mark('change', one)}
        aria-label={`${next ? 'Change the step' : 'Add a step'} for ${title}, ${company}`}
        onClick={() => edit({ what: next?.what ?? '', on: next?.on ?? today })}
      >
        {next ? 'Change the step' : 'Add a step'}
      </button>
      <GoogleLink one={one} />
    </p>
  )
}
