import { useState } from 'preact/hooks'
import data from '../data/programs.json'
import {
  GROUPS,
  type Group,
  judgeProgram,
  KINDS,
  type Kind,
  type Program,
  type When,
  when,
} from '../lib/program.ts'
import { ProfileLine } from './profile-line.tsx'
import './programs.css'
import { TrackButton } from './track-button.tsx'
import { vault } from './vault.ts'
import { VerdictView } from './verdict-view.tsx'

// tests/unit/programs-data.test.ts checks that the file has this shape.
const PROGRAMS = data as unknown as Program[]
const ORDER = Object.keys(GROUPS) as Group[]

const longDate = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

/** Programs: the student programs that come back each year, with the Verdict for this Student. */
export default function Programs() {
  const [kind, setKind] = useState<Kind | ''>('')
  const [chosen, choose] = useState<Group | null>(null)
  // The day of the Student's own clock, as 2027-01-31.
  const today = new Intl.DateTimeFormat('en-CA').format(new Date())
  const dated = PROGRAMS.filter(program => !kind || program.kind === kind)
    .map(program => ({ program, now: when(program, today) }))
    .sort((a, b) => a.now.sort.localeCompare(b.now.sort))
  const of = (group: Group) => dated.filter(({ now }) => now.group === group)
  // Open the first group that has something in it.
  const group = chosen ?? ORDER.find(id => of(id).length) ?? 'open'
  const shown = of(group)

  return (
    <div class="programs">
      <h1 class="hidden">Programs</h1>
      <ProfileLine />
      <div class="split">
        <section aria-label="Programs">
          <fieldset class="choices">
            <legend class="hidden">Show</legend>
            {ORDER.map(id => (
              <label key={id}>
                <input
                  type="radio"
                  name="group"
                  checked={id === group}
                  onChange={() => choose(id)}
                />
                {GROUPS[id]} <span class="quiet">{of(id).length}</span>
              </label>
            ))}
          </fieldset>
          {shown.length === 0 && <p class="none">No program of this kind is in this group.</p>}
          <ul class="items">
            {shown.map(({ program, now }) => (
              <Item key={program.id} program={program} now={now} />
            ))}
          </ul>
        </section>
        <aside class="stack">
          <label class="field">
            <span>Kind of program</span>
            <select
              value={kind}
              onChange={event => setKind(event.currentTarget.value as Kind | '')}
            >
              <option value="">all kinds</option>
              {Object.entries(KINDS).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <p class="quiet small" role="status">
            {dated.length} programs, {shown.length} in this group.
          </p>
          <p class="quiet small">
            Dates and rules change. Check the program page before you apply.
          </p>
          <p class="small">
            <a href="/guide/how-patra-decides">How the tool decides</a>
          </p>
        </aside>
      </div>
    </div>
  )
}

function Item({ program, now }: { program: Program; now: When }) {
  const { id, name, organiser, url, datesUrl, pay, place, length, needs, note, ownWords } = program
  const verdict = judgeProgram(program, vault.value.profile, now.applyOn)
  const lines = new Set(
    [...Object.values(program.facts).map(fact => fact.line), program.check?.line].filter(
      line => line !== undefined,
    ),
  )
  return (
    <li class="program">
      <h2 class="name">{name}</h2>
      <p class="quiet">
        {organiser}. {KINDS[program.kind]}
      </p>
      <p class="when">{now.text}</p>
      <VerdictView verdict={verdict} />
      <dl>
        {[
          ['Pay', pay],
          ['Place', place],
          ['Length', length],
          ['You need', needs],
        ].map(
          ([term, value]) =>
            value && (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>
      {note && <p class="note">{note}</p>}
      {ownWords && (
        <p class="note">
          It can reject an application that an AI wrote. Write it yourself.{' '}
          {ownWords.line && <q class="quiet">{ownWords.line}</q>}
        </p>
      )}
      <p class="acts small">
        <a href={url} target="_blank" rel="noopener noreferrer">
          Open the program page
        </a>
        {datesUrl && (
          <a href={datesUrl} target="_blank" rel="noopener noreferrer">
            Open the dates page
          </a>
        )}
        <TrackButton
          thing={{
            kind: 'program',
            title: name,
            company: organiser,
            url,
            closesOn: now.closesOn,
            from: id,
          }}
        />
      </p>
      {lines.size > 0 && (
        <details class="small">
          <summary>
            Lines from the official page, read on {longDate(program.checkedOn)} ({lines.size})
          </summary>
          <ul>
            {[...lines].map(line => (
              <li key={line}>
                <q>{line}</q>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  )
}
