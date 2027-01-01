import { STATES, type State } from '../lib/vault.ts'
import { Pick } from './profile-line.tsx'
import { changeApplication, removeApplication, vault } from './vault.ts'
import { dayName } from './words.ts'

/** Track: what the Student acts on, and how far it is. */
export default function Track() {
  const { applications } = vault.value
  if (applications.length === 0) {
    return (
      <p>
        Nothing here yet. <a href="/find">Find an opening</a> and choose 'Track it'.
      </p>
    )
  }
  return (
    <ul class="items">
      {applications.map(({ id, title, company, url, state, closesOn }) => (
        <li key={id}>
          <h2 class="name">{title}</h2>
          <p class="quiet">
            {company}
            {closesOn && `. Closes on ${dayName(closesOn)}`}
          </p>
          <p class="acts">
            <Pick
              label={`State of ${title}, ${company}`}
              value={state}
              from={Object.entries(STATES)}
              onPick={next => changeApplication(id, { state: next as State })}
            />
            <a href={url} target="_blank" rel="noopener">
              Open the posting
            </a>
            <button type="button" class="act" onClick={() => removeApplication(id)}>
              Remove
            </button>
          </p>
        </li>
      ))}
    </ul>
  )
}
