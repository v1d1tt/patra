import { ANSWERS, type Verdict } from '../lib/verdict.ts'

/** The line that decides, the Verdict in words, and the other reasons. */
export function VerdictView({ verdict: { answer, reasons } }: { verdict: Verdict }) {
  const [main, ...others] = reasons
  return (
    <>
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
    </>
  )
}
