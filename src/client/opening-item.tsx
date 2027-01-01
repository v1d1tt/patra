import type { Opening } from '../lib/opening.ts'
import { ANSWERS, type Verdict } from '../lib/verdict.ts'
import { track, tracked } from './vault.ts'
import { dayName, shortFacts } from './words.ts'

interface Props {
  opening: Opening
  verdict: Verdict
  sourceName: string
}

/** One Opening with the line that decides. */
export function OpeningItem({ opening, verdict, sourceName }: Props) {
  const { title, company, url, facts, closesOn, id } = opening
  const { answer, reasons } = verdict
  const [main, ...others] = reasons
  return (
    <li class="opening">
      <h2 class="name">{title}</h2>
      <p class="quiet">
        {company}. {shortFacts(facts)}
        {closesOn && `. Closes on ${dayName(closesOn)}`}
      </p>
      {main.line && (
        <q class="proof">
          <span class={answer}>{main.line}</span>
        </q>
      )}
      <p class="verdict">
        <b>{ANSWERS[answer]}.</b> {answer !== 'take' && main.text}
      </p>
      {others.length > 0 && (
        <ul class="others">
          {others.map(reason => (
            <li key={reason.text}>
              {reason.text} {reason.line && <span class="quiet">“{reason.line}”</span>}
            </li>
          ))}
        </ul>
      )}
      <p class="acts small">
        <a href={url} target="_blank" rel="noopener">
          Open on {sourceName}
        </a>
        {tracked(url) ? (
          <a href="/track">In your list</a>
        ) : (
          <button
            type="button"
            class="act"
            onClick={() => track({ kind: 'internship', title, company, url, closesOn, from: id })}
          >
            Track it
          </button>
        )}
      </p>
    </li>
  )
}
