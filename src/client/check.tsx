import { useState } from 'preact/hooks'
import type { BoardNames } from '../lib/boards.ts'
import { type Found, factsOf, fromList, linkIn, pasted } from '../lib/found.ts'
import { openingAt } from '../lib/same.ts'
import { findTraps } from '../lib/traps.ts'
import { ANSWERS, judge } from '../lib/verdict.ts'
import './check.css'
import { FoundView } from './found-view.tsx'
import { ProfileLine } from './profile-line.tsx'
import { list, loadList } from './shared-list.ts'
import { vault } from './vault.ts'

/** A field that the source can fill. What it filled goes when the posting changes. */
interface Field {
  value: string
  fromSource: boolean
}
const EMPTY: Field = { value: '', fromSource: false }

/** The Opening of the Shared List with this link. The link stays in the browser. */
async function inList(link: string): Promise<Found | null> {
  if (list.value.is !== 'ready') await loadList()
  const state = list.value
  const opening = state.is === 'ready' ? openingAt(state.now.openings, link) : undefined
  return opening ? fromList(opening) : null
}

/** The result in one line. It is made again when the Profile or a field changes. */
function inShort(found: Found): string {
  const { answer } = judge(factsOf(found), vault.value.profile)
  // The list does not keep the whole text, so there are no signs to count.
  const signs = found.listed ? 0 : findTraps(found.lines, found.company, found).length
  const trap = signs ? ` ${signs} ${signs === 1 ? 'sign' : 'signs'} of a trap.` : ''
  return `Checked.${trap} ${ANSWERS[answer]}.`
}

/** Check: one posting that the Student found somewhere else. */
export default function Check({ names }: { names: BoardNames }) {
  const [text, setText] = useState('')
  const [company, setCompany] = useState(EMPTY)
  const [title, setTitle] = useState(EMPTY)
  const [found, setFound] = useState<Found | null>(null)
  const [status, setStatus] = useState('')
  const [reading, setReading] = useState(false)

  function changeText(next: string) {
    setText(next)
    setFound(null)
    setStatus('')
    if (company.fromSource) setCompany(EMPTY)
    if (title.fromSource) setTitle(EMPTY)
  }

  function show(next: Found) {
    // The Student can type while a link is read, so the fill looks at the field as it is then.
    const fill = (value: string) => (field: Field) =>
      field.value.trim() || !value ? field : { value, fromSource: true }
    setCompany(fill(next.company))
    setTitle(fill(next.title))
    setFound(next)
    setStatus('')
  }

  async function check(event: Event) {
    event.preventDefault()
    const link = linkIn(text)
    if (!link) return show(pasted(text))
    setReading(true)
    setFound(null)
    setStatus('Patra reads the link.')
    try {
      const listed = await inList(link)
      if (listed) return show(listed)
      const { readLink } = await import('./posting.ts')
      const answer = await readLink(link, 'here', names)
      if ('found' in answer) show(answer.found)
      else setStatus(answer.sorry)
    } catch {
      setStatus('The link was not read. Try again, or paste the text of the posting.')
    } finally {
      setReading(false)
    }
  }

  const shown = found && {
    ...found,
    company: company.value.trim(),
    title: title.value.trim() || found.title,
  }

  return (
    <div class="check">
      <h1>Check a posting</h1>
      <p>
        Got a posting in a chat group? Paste it here to see if you can take it, and if it shows
        signs of a trap.
      </p>
      <ProfileLine />
      <form class="stack" onSubmit={check}>
        <label class="field">
          <span>The posting, or a link to it</span>
          <textarea
            name="posting"
            rows={10}
            required
            maxLength={40_000}
            readOnly={reading}
            value={text}
            onInput={event => changeText(event.currentTarget.value)}
          />
        </label>
        <label class="field">
          <span>Company</span>
          <input
            name="company"
            maxLength={200}
            autocomplete="off"
            value={company.value}
            onInput={event => setCompany({ value: event.currentTarget.value, fromSource: false })}
          />
        </label>
        <label class="field">
          <span>Title of the opening</span>
          <input
            name="title"
            maxLength={300}
            autocomplete="off"
            value={title.value}
            onInput={event => setTitle({ value: event.currentTarget.value, fromSource: false })}
          />
        </label>
        <button type="submit" class="button" disabled={reading}>
          {reading ? 'Reading' : 'Check it'}
        </button>
      </form>
      <p class="status" aria-live="polite">
        {shown ? inShort(shown) : status}
      </p>
      {shown && (
        <>
          <FoundView found={shown} />
          {!shown.company && (
            <p class="small">To write to them, type the name in the field Company.</p>
          )}
        </>
      )}
    </div>
  )
}
