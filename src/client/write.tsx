import { signal } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import YOUNG from '../data/companies.json'
import type { Hirer } from '../lib/hiring.ts'
import { KINDS } from '../lib/letter.ts'
import { LetterEditor } from './letter-editor.tsx'
import { startLetter } from './letters.ts'
import { askWhoIsHiring } from './public-sites.ts'
import { TrackButton } from './track-button.tsx'
import { removeLetter, vault } from './vault.ts'
import { dayName } from './words.ts'
import './write.css'

const LISTS = { young: 'Young companies', hiring: 'Hiring on Hacker News' }
type ListName = keyof typeof LISTS

/** The id of the Letter that is open. It is in the address, so 'Back' closes the Letter. */
const open = signal(location.hash.slice(1))
window.addEventListener('hashchange', () => {
  open.value = location.hash.slice(1)
  window.scrollTo(0, 0)
})

/** Write: the first message to one company, from the choice of the company to 'I sent it'. */
export default function Write() {
  const letter = vault.value.letters.find(({ id }) => id === open.value)
  return letter ? <LetterEditor key={letter.id} letter={letter} /> : <Start />
}

function Start() {
  const [list, show] = useState<ListName>('young')
  return (
    <>
      <h1>Write to a company</h1>
      <p class="say lead">
        People answer a letter when its first sentence is true for their company only. Patra marks
        each sentence that could go to anyone.
      </p>
      <Other />
      <Letters />
      <section class="part">
        <fieldset class="choices">
          <legend class="hidden">Companies</legend>
          {(Object.keys(LISTS) as ListName[]).map(id => (
            <label key={id}>
              <input type="radio" name="list" checked={id === list} onChange={() => show(id)} />
              {LISTS[id]}
            </label>
          ))}
        </fieldset>
        {list === 'young' ? <Young /> : <Hiring />}
      </section>
    </>
  )
}

/** Any company that the Student names. */
function Other() {
  return (
    <form
      class="other"
      onSubmit={event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const site = String(data.get('site'))
        startLetter({ company: String(data.get('company')).trim(), site: site || null })
      }}
    >
      <label class="field">
        <span>Company</span>
        <input name="company" required maxLength={100} pattern=".*\S.*" autocomplete="off" />
      </label>
      <label class="field">
        <span>Their site</span>
        <input
          name="site"
          type="url"
          pattern="https?://.+"
          placeholder="https://"
          maxLength={500}
          autocomplete="off"
        />
      </label>
      <button type="submit" class="button">
        Write to them
      </button>
    </form>
  )
}

/** The Letters that the Student has now. */
function Letters() {
  const { letters } = vault.value
  if (letters.length === 0) return null
  return (
    <section class="part">
      <h2>Your letters</h2>
      <ul class="items letters">
        {letters.map(({ id, company, kind, hook, sentOn }) => (
          <li key={id}>
            <h3>{company}</h3>
            <p class="quiet">
              {KINDS[kind].name}.{' '}
              {sentOn ? `Sent on ${dayName(sentOn)}.` : hook ? 'Not sent.' : 'It has no Hook yet.'}
            </p>
            {hook && <p class="first">{hook.fact}</p>}
            <p class="acts small">
              <a href={`#${id}`}>Open</a>
              <button type="button" class="act" onClick={() => removeLetter(id)}>
                Remove
              </button>
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Young() {
  return (
    <>
      <p class="quiet note">
        Checked on {dayName(YOUNG.checkedOn)} {YOUNG.checkedOn.slice(0, 4)}. None of them promises
        an internship. You ask for one.
      </p>
      <ul class="items companies">
        {YOUNG.companies.map(({ name, site, what, reason, proof }) => (
          <li key={name}>
            <h2 class="name">{name}</h2>
            <p>{what}.</p>
            <p class="quiet">
              {reason}{' '}
              <a href={proof} target="_blank" rel="noopener">
                See it
              </a>
            </p>
            <p class="acts small">
              <button
                type="button"
                class="act"
                onClick={() => startLetter({ company: name, site })}
              >
                Write to them
              </button>
              <a href={site} target="_blank" rel="noopener">
                Their site
              </a>
              <TrackButton thing={{ kind: 'company', title: what, company: name, url: site }} />
            </p>
          </li>
        ))}
      </ul>
    </>
  )
}

type Thread = { is: 'loading' | 'failed' } | { is: 'ready'; title: string; companies: Hirer[] }

/** The newest thread of Hacker News in which companies ask for people. */
function Hiring() {
  const [thread, set] = useState<Thread>({ is: 'loading' })
  const load = () => {
    set({ is: 'loading' })
    askWhoIsHiring().then(
      answer => set(answer ? { is: 'ready', ...answer } : { is: 'failed' }),
      () => set({ is: 'failed' }),
    )
  }
  useEffect(load, [])
  if (thread.is !== 'ready') {
    return thread.is === 'loading' ? (
      <p class="note">The thread loads.</p>
    ) : (
      <p class="note">
        Hacker News did not answer.{' '}
        <button type="button" class="act" onClick={load}>
          Try again
        </button>
      </p>
    )
  }
  return (
    <>
      <p class="quiet note">
        {thread.title}. The first line of {thread.companies.length} posts is open to the world or to
        India. The <span class="theirs">yellow</span> ones name students or people without
        experience.
      </p>
      <ul class="items companies">
        {thread.companies.map(({ company, line, url, forStudents }) => (
          <li key={url}>
            <h2 class="name">{company}</h2>
            <p class="first">
              <span class={forStudents ? 'theirs' : ''}>{line}</span>
            </p>
            <p class="acts small">
              <button type="button" class="act" onClick={() => startLetter({ company })}>
                Write to them
              </button>
              <a href={url} target="_blank" rel="noopener">
                Open the post
              </a>
              <TrackButton
                thing={{ kind: 'company', title: 'Hiring on Hacker News', company, url }}
              />
            </p>
          </li>
        ))}
      </ul>
    </>
  )
}
