import { type Found, factsOf } from '../lib/found.ts'
import type { Facts } from '../lib/opening.ts'
import { findTraps } from '../lib/traps.ts'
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

/** One Found Posting: the Verdict, each Fact with its line, and the signs of a trap. */
export function FoundView({ found }: { found: Found }) {
  const { title, company, url, lines, closesOn, hasPage } = found
  const facts = factsOf(found)
  const verdict = judge(facts, vault.value.profile)
  const signs = findTraps(lines, company, { hasPage })
  const stated = (Object.keys(NAMES) as (keyof Facts)[]).flatMap(name => {
    const fact = facts[name]
    return fact ? [{ name: NAMES[name], line: fact.line }] : []
  })
  return (
    <article class="found">
      <h2 class="name">{title || 'Your posting'}</h2>
      {company && <p class="quiet">{company}</p>}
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
      {!url && <p class="small">To track it, add its link to the text and check again.</p>}
      {!company && <p class="small">To write to them, give the name of the company.</p>}
    </article>
  )
}
