import type { ListedOpening } from '../lib/opening.ts'
import type { Verdict } from '../lib/verdict.ts'
import { startLetter } from './letters.ts'
import { TrackButton } from './track-button.tsx'
import { VerdictView } from './verdict-view.tsx'
import { dayName, shortFacts } from './words.ts'

interface Props {
  opening: ListedOpening
  verdict: Verdict
}

/** One Opening with the line that decides. */
export function OpeningItem({ opening, verdict }: Props) {
  const { title, company, url, source, facts, closesOn, id } = opening
  return (
    <li class="opening">
      <h2 class="name">{title}</h2>
      <p class="quiet">
        {company}. {shortFacts(facts)}
        {closesOn && `. Closes on ${dayName(closesOn)}`}
      </p>
      <VerdictView verdict={verdict} />
      <p class="acts small">
        <a href={url} target="_blank" rel="noopener">
          {/* The terms of Himalayas ask for its name on the link. */}
          {source === 'himalayas' ? 'Open on Himalayas' : 'Open the posting'}
        </a>
        <TrackButton thing={{ kind: 'internship', title, company, url, closesOn, from: id }} />
        <button type="button" class="act" onClick={() => startLetter({ company, opening: url })}>
          Write to them
        </button>
      </p>
    </li>
  )
}
