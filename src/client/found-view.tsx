import { useState } from 'preact/hooks'
import { type Found, factsOf, linkIn } from '../lib/found.ts'
import type { Facts } from '../lib/opening.ts'
import { findTraps, type Sign } from '../lib/traps.ts'
import { judge } from '../lib/verdict.ts'
import './check.css'
import { startLetter } from './letters.ts'
import { TrackButton } from './track-button.tsx'
import { vault } from './vault.ts'
import { VerdictView } from './verdict-view.tsx'

const NAMES: Record<keyof Facts, string> = {
  place: 'Place',
  students: 'Students',
  batch: 'Graduation year',
  year: 'Year of study',
  degree: 'Degree',
  experience: 'Work experience',
  college: 'Colleges or courses',
  permit: 'Work permit',
  hours: 'Hours',
  months: 'Length',
  starts: 'Start',
  pay: 'Pay',
}

function Signs({ signs }: { signs: Sign[] }) {
  return (
    <>
      <h3>Signs of a trap</h3>
      {signs.length === 0 ? (
        <p>No sign of these traps in the text.</p>
      ) : (
        <ul class="signs">
          {signs.map(({ trap, line, text }) => (
            <li key={trap}>
              {line === null ? (
                <p>Patra finds no company name in this posting.</p>
              ) : (
                <q class="proof">{line}</q>
              )}
              <p>{text}</p>
            </li>
          ))}
        </ul>
      )}
      <p class="small">
        <a href="/guide/traps">Read about traps</a>
      </p>
    </>
  )
}

/** One Found Posting: the signs of a trap, the Verdict, and each Fact with its line. */
export function FoundView({ found }: { found: Found }) {
  const { title, company, lines, closesOn, hasPage, listed } = found
  /** The link that the Student adds, when the posting has none. */
  const [added, add] = useState('')
  const url = found.url ?? linkIn(added)
  const facts = factsOf(found)
  const verdict = judge(facts, vault.value.profile)
  const signs = listed ? [] : findTraps(lines, company, { hasPage })
  const stated = (Object.keys(NAMES) as (keyof Facts)[]).flatMap(name => {
    const fact = facts[name]
    return fact ? [{ name: NAMES[name], line: fact.line }] : []
  })
  return (
    <article class="found">
      <h2 class="name">{title || 'Your posting'}</h2>
      {company && <p class="quiet">{company}</p>}
      {/* A warning comes before the Verdict: 'You can' must not stand above a fee. */}
      {signs.length > 0 && <Signs signs={signs} />}
      {listed && (
        <p>
          This opening is in the list of Patra.{' '}
          {listed.read
            ? 'The list keeps only the lines below, so Patra did not look for signs of a trap.'
            : 'Patra did not read the full text. It has only the title and the place.'}
        </p>
      )}
      <VerdictView verdict={verdict} />

      <h3>What the posting says</h3>
      {stated.length === 0 ? (
        <p>Patra found no condition in this text.</p>
      ) : (
        <dl class="facts">
          {stated.map(({ name, line }) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>
                <q>{line}</q>
              </dd>
            </div>
          ))}
        </dl>
      )}

      {!listed && signs.length === 0 && <Signs signs={signs} />}

      <p class="acts">
        {url && (
          <>
            <a href={url} target="_blank" rel="noopener noreferrer">
              Open the posting
            </a>
            <TrackButton
              thing={{
                kind: 'internship',
                title: title || 'Internship',
                company,
                url,
                closesOn,
                from: listed?.id ?? null,
              }}
            />
          </>
        )}
        {company && (
          <button type="button" class="act" onClick={() => startLetter({ company, opening: url })}>
            Write to them
          </button>
        )}
      </p>
      {!found.url && (
        <>
          <label class="field">
            <span>Add the link of the posting to track it.</span>
            <input
              type="url"
              maxLength={2000}
              placeholder="https://"
              autocomplete="off"
              value={added}
              onInput={event => add(event.currentTarget.value)}
            />
          </label>
          {added.trim() && !url && (
            <p class="small">This is not a full link. Copy it from the address bar.</p>
          )}
        </>
      )}
    </article>
  )
}
