/*
  The parts of the start page that react to the Student: the sentence with the year, and the
  three invented postings with their Verdicts. The year goes into the Profile only when the
  Student presses the button, so to try the postings changes nothing.
*/
import { signal } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import { useEffect } from 'preact/hooks'
import type { DemoPosting } from '../data/start.ts'
import { emptyProfile } from '../lib/profile.ts'
import { ANSWERS, judge } from '../lib/verdict.ts'

/** One year for all sentences of the page. Null until the Student or the browser gives it. */
const year = signal<number | null>(null)

/*
  The page is made in the build, and the first render in the browser must be the same, or the
  two show different years in a new year. So both start from the year of the build.
*/
const shown = (built: number) => year.value ?? built + 2

// The Vault loads after the page, because it needs the browser.
const vault = () => import('./vault.ts')

function useOwnYear() {
  useEffect(() => {
    vault().then(({ vault }) => {
      year.value ??= vault.value.profile.graduates ?? new Date().getFullYear() + 2
    })
  }, [])
}

function Sentence({ built }: { built: number }) {
  useOwnYear()
  const one = shown(built)
  const offered = Array.from({ length: 6 }, (_, n) => built + n)
  const years = offered.includes(one) ? offered : [one, ...offered]
  return (
    <p class="say">
      I graduate in{' '}
      <select
        class="pick"
        aria-label="Year you graduate"
        value={String(one)}
        onChange={event => {
          year.value = Number(event.currentTarget.value)
        }}
      >
        {years.map(option => (
          <option key={option} value={String(option)}>
            {option}
          </option>
        ))}
      </select>
      .
    </p>
  )
}

/** Keep the year, then go to Find. Without JavaScript the link goes there alone. */
async function keep(event: MouseEvent, built: number) {
  // A click for a new tab stays with the browser. This page stays, so the year is still kept.
  const here = !(event.metaKey || event.ctrlKey || event.shiftKey)
  if (here) event.preventDefault()
  try {
    const { changeProfile } = await vault()
    changeProfile({ graduates: shown(built) })
  } finally {
    if (here) location.assign('/find')
  }
}

/** The first question of the tool. */
export function Question({ built }: { built: number }) {
  return (
    <div class="question">
      <Sentence built={built} />
      <a class="button" href="/find" onClick={event => keep(event, built)}>
        Show what I can take
      </a>
    </div>
  )
}

/**
 * The three postings, each with the line that decides and the Verdict for the chosen year.
 * The children are the heading and the text, which stay next to the sentence.
 */
export function Demo({
  postings,
  built,
  children,
}: {
  postings: DemoPosting[]
  built: number
  children?: ComponentChildren
}) {
  const profile = { ...emptyProfile(), graduates: shown(built) }
  const judged = postings.map(posting => ({ posting, ...judge(posting.facts, profile) }))
  return (
    <>
      <div class="told">
        {children}
        <Sentence built={built} />
      </div>
      <div class="shown">
        <p class="hidden" aria-live="polite">
          {judged.map(({ posting, answer }) => `${posting.company}: ${ANSWERS[answer]}.`).join(' ')}
        </p>
        <ul class="postings">
          {judged.map(({ posting, answer, reasons: [reason] }) => (
            <li key={posting.company}>
              <article class="posting">
                <h3>{posting.title}</h3>
                <p>{posting.company}</p>
                <p>{posting.place}</p>
                <ul class="words">
                  {posting.lines.map(line => (
                    <li key={line}>
                      <span class={line === reason.line ? `run ${answer}` : undefined}>{line}</span>
                    </li>
                  ))}
                </ul>
                {reason.line === null && <div class="run missing" aria-hidden="true" />}
              </article>
              <p class="answer">
                <b>{ANSWERS[answer]}.</b> {answer !== 'take' && reason.text}
              </p>
              {reason.question && <p class="to-ask">Ask them: ‘{reason.question}’</p>}
            </li>
          ))}
        </ul>
        <p class="quiet">These postings are invented.</p>
        <p>
          <a href="/check">Got a posting from a chat group? Check it.</a>
        </p>
      </div>
    </>
  )
}
