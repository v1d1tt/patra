import { useEffect, useRef, useState } from 'preact/hooks'
import { merge } from '../lib/merge.ts'
import { dayOf } from '../lib/next-step.ts'
import { type Degree, WORK, type Work } from '../lib/opening.ts'
import { MOST, type Vault } from '../lib/vault.ts'
import { checkVault, isLink } from '../lib/vault-check.ts'
import { copy, deleteAll, forget, makeCopy, type Trouble, useCode } from './copy.ts'
import { ProfileLine } from './profile-line.tsx'
import { saveFile } from './save-file.ts'
import { change, changeProfile, vault } from './vault.ts'
import { clock, dayName } from './words.ts'
import './you.css'

const SAVED = 'Saved in this browser.'
/** More than a Vault can be. A larger file is not read at all. */
const MOST_FILE_BYTES = 5_000_000

const hasCopy = () => copy.value.stored?.savedAt != null && copy.value.trouble !== 'gone'

/** You: the Profile, the Locked Copy and the data of the Student. */
export default function You() {
  // A new round empties all inputs and messages, after all data is deleted.
  const [round, setRound] = useState(0)
  return (
    <div class="you">
      <p>
        {hasCopy()
          ? 'Your data is in this browser. The server has a copy that only your Vault Code opens.'
          : 'Your data stays in this browser.'}
      </p>
      <Details key={`details ${round}`} />
      <Proofs key={`proofs ${round}`} />
      <About key={`about ${round}`} />
      <Devices key={`devices ${round}`} />
      <YourData onDeleted={() => setRound(round + 1)} />
    </div>
  )
}

function Details() {
  const { degree, graduates, home, termHours, breakFrom, breakTo, breakPlace, work } =
    vault.value.profile
  const now = JSON.stringify([
    degree,
    graduates,
    home,
    termHours,
    breakFrom,
    breakTo,
    breakPlace,
    work,
  ])
  const [atStart] = useState(now)
  const turn = (kind: Work, on: boolean) =>
    changeProfile({ work: on ? [...work, kind] : work.filter(other => other !== kind) })
  return (
    <section class="stack">
      <h2>Your profile</h2>
      <ProfileLine />
      <label class="field">
        <span>The degree that you study for</span>
        <select
          value={degree}
          onChange={event => changeProfile({ degree: event.currentTarget.value as Degree })}
        >
          <option value="bachelor">Bachelor's</option>
          <option value="master">Master's</option>
          <option value="phd">PhD</option>
        </select>
      </label>
      <label class="field">
        <span>The country where you live and may work without a permit</span>
        <input
          maxLength={MOST.country}
          value={home}
          onChange={event => {
            const country = event.currentTarget.value.trim()
            if (country) changeProfile({ home: country })
            else event.currentTarget.value = home
          }}
        />
      </label>
      <fieldset class="kinds">
        <legend>Kinds of work</legend>
        {(Object.keys(WORK) as Work[]).map(kind => (
          <label key={kind}>
            <input
              type="checkbox"
              checked={work.includes(kind)}
              onChange={event => turn(kind, event.currentTarget.checked)}
            />
            {WORK[kind]}
          </label>
        ))}
      </fieldset>
      <p role="status">{now !== atStart && SAVED}</p>
    </section>
  )
}

function Proofs() {
  const { proofs } = vault.value.profile
  const [what, setWhat] = useState('')
  const [url, setUrl] = useState('')
  const [said, say] = useState('')

  const add = (event: Event) => {
    event.preventDefault()
    const proof = { what: what.trim(), url: url.trim() }
    if (!proof.what) return say('Write what you made. Nothing changed.')
    if (!isLink(proof.url)) {
      return say("The link must start with 'http://' or 'https://'. Nothing changed.")
    }
    changeProfile({ proofs: [...proofs, proof] })
    setWhat('')
    setUrl('')
    say('The proof is added.')
  }

  return (
    <section class="stack">
      <h2>Your proofs</h2>
      <p>Things that you made, with a link that anyone can open.</p>
      {proofs.length > 0 && (
        <ul class="proofs">
          {proofs.map((proof, at) => (
            <li key={`${proof.url} ${proof.what}`}>
              <a href={proof.url} target="_blank" rel="noopener">
                {proof.what}
              </a>{' '}
              <span class="quiet">{proof.url}</span>{' '}
              <button
                type="button"
                class="act"
                aria-label={`Remove the proof ${proof.what}`}
                onClick={() => {
                  changeProfile({ proofs: proofs.filter((_, other) => other !== at) })
                  say('The proof is removed.')
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {proofs.length < MOST.proofs ? (
        <form class="stack" noValidate onSubmit={add}>
          <label class="field">
            <span>What you made</span>
            <input
              maxLength={MOST.what}
              value={what}
              onInput={event => setWhat(event.currentTarget.value)}
            />
          </label>
          <label class="field">
            <span>Link</span>
            <input
              type="url"
              maxLength={MOST.url}
              value={url}
              onInput={event => setUrl(event.currentTarget.value)}
            />
          </label>
          <button type="submit" class="button">
            Add the proof
          </button>
        </form>
      ) : (
        <p>You have {MOST.proofs} proofs. Remove one to add another.</p>
      )}
      <p role="status">{said}</p>
    </section>
  )
}

function About() {
  const { about } = vault.value.profile
  const [atStart] = useState(about)
  return (
    <section class="stack">
      <h2>About you</h2>
      <label class="field">
        <span>In your own words: what you want to do, and what you are good at</span>
        <textarea
          maxLength={MOST.about}
          value={about}
          onInput={event => changeProfile({ about: event.currentTarget.value })}
        />
      </label>
      <p role="status">{about !== atStart && SAVED}</p>
    </section>
  )
}

const TROUBLE: Record<Trouble, string> = {
  offline: 'No network. Your data is safe here. The tool tries again.',
  failed: 'The server did not save the copy. Your data is safe here. The tool tries again.',
  full: 'The server has no room for the copy now. Your data is safe here. Try again tomorrow.',
  large: 'Your data is over 512 KB, so the copy cannot hold it. Remove old notes.',
  invalid: 'A part of your data does not fit in a copy, so the copy is not saved.',
  unreadable: 'This browser cannot read the copy on the server. Nothing changed here.',
  gone: 'The copy is gone from the server. Another device deleted it, or nobody used it for 18 months.',
}

/** ' at 2:05 PM', with the day first when it was not today. */
const savedWhen = (time: number) => {
  const date = new Date(time)
  const day = dayOf(date) === dayOf(new Date()) ? '' : ` on ${dayName(dayOf(date))}`
  return `${day} at ${clock(date.toISOString())}`
}

/** The state of the copy in words. */
function stateWords(): string {
  const { stored, saving, trouble } = copy.value
  if (!stored) return 'Only here. There is no copy on the server.'
  if (saving) return 'Saving the copy.'
  if (trouble) return TROUBLE[trouble]
  if (stored.savedAt === null) return 'Only here. The copy is not on the server yet.'
  return `Saved on the server${savedWhen(stored.savedAt)}.`
}

const JOIN = {
  joined: 'This device now has the copy. What was here is in it too.',
  typo: 'This is not a Vault Code. It has 26 letters and digits. Check each one.',
  none: 'No copy has this code. Check each letter.',
  offline: 'No network. Try again when you are online.',
  failed: 'The server did not answer. Try again.',
}

function Devices() {
  const { stored, trouble } = copy.value
  const [shown, show] = useState(false)
  const [typed, type] = useState('')
  const [said, say] = useState('')

  const make = async () => {
    say('')
    show(true)
    await makeCopy()
  }
  const join = async (event: Event) => {
    event.preventDefault()
    say('Looking for the copy.')
    const result = await useCode(typed)
    say(result in JOIN ? JOIN[result as keyof typeof JOIN] : TROUBLE[result as Trouble])
    if (result === 'joined') type('')
  }
  const keepHere = async () => {
    await forget()
    say('Your data stays here. This device has no copy now.')
  }
  const copyCode = () =>
    navigator.clipboard.writeText(stored?.code ?? '').then(
      () => say('The code is copied.'),
      () => say('The browser did not copy the code. Write it down.'),
    )

  return (
    <section class="stack">
      <h2>On more than one device</h2>
      <p role="status">{stateWords()}</p>
      {!stored && (
        <>
          <p>
            Make a Vault Code to use your data on your phone and your computer. Your browser locks
            the data first, so the server cannot read it.
          </p>
          <button type="button" class="button" onClick={make}>
            Make a Vault Code
          </button>
          <form class="stack" onSubmit={join}>
            <label class="field">
              <span>Or write the Vault Code from your other device</span>
              {/* No `name`: the code must never become a part of an address. */}
              <input
                value={typed}
                maxLength={60}
                autocomplete="off"
                autocapitalize="characters"
                spellcheck={false}
                onInput={event => type(event.currentTarget.value)}
              />
            </label>
            <button type="submit" class="button">
              Use this code
            </button>
          </form>
        </>
      )}
      {stored && (trouble === 'gone' || trouble === 'unreadable') && (
        <p class="acts">
          <button type="button" class="act" onClick={keepHere}>
            Keep the data here only
          </button>
          <button type="button" class="act" onClick={make}>
            Make a new copy
          </button>
        </p>
      )}
      {stored && trouble !== 'gone' && trouble !== 'unreadable' && (
        <>
          <p>
            Your Vault Code opens the copy. Write it down. On your other device, open You and write
            the code there. Nobody can make the code again if you lose it.
          </p>
          {shown ? (
            <>
              <p class="code">
                <code>{stored.code}</code>
              </p>
              <p class="acts">
                <button type="button" class="act" onClick={copyCode}>
                  Copy the code
                </button>
                <button type="button" class="act" onClick={() => show(false)}>
                  Hide the code
                </button>
              </p>
            </>
          ) : (
            <button type="button" class="act" onClick={() => show(true)}>
              Show the code
            </button>
          )}
        </>
      )}
      <p role="status">{said}</p>
    </section>
  )
}

function YourData({ onDeleted }: { onDeleted: () => void }) {
  const [asks, ask] = useState(false)
  const [said, say] = useState('')
  const keep = useRef<HTMLButtonElement>(null)
  // The safe answer gets the keyboard.
  useEffect(() => {
    if (asks) keep.current?.focus()
  }, [asks])

  const takeOut = () => {
    saveFile('patra-data.json', 'application/json', JSON.stringify(vault.value, null, 2))
    say('Saved patra-data.json. This file is not locked, so keep it in a safe place.')
  }
  const bringBack = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    // So that the same file can be chosen again.
    input.value = ''
    if (!file) return
    let found: Vault | null = null
    try {
      if (file.size <= MOST_FILE_BYTES) found = checkVault(JSON.parse(await file.text()))
    } catch {
      // Not JSON. The message below says it.
    }
    if (!found) return say('This file is broken or is not from Patra. Nothing changed.')
    change(merge(vault.value, found))
    say('The file is added to your data. What you removed after the file was made stays removed.')
  }
  const remove = async () => {
    say('Deleting.')
    if (!(await deleteAll())) {
      return say('The server did not answer, so nothing is deleted. Your code is kept. Try again.')
    }
    ask(false)
    onDeleted()
    say('All your data is deleted.')
  }

  return (
    <section class="stack">
      <h2>Your data</h2>
      <button type="button" class="button" onClick={takeOut}>
        Take out your data
      </button>
      <label class="field">
        <span>Bring a file back. The tool adds it to what you have here.</span>
        <input
          type="file"
          accept=".json,application/json"
          onChange={event => bringBack(event.currentTarget)}
        />
      </label>
      {asks ? (
        <>
          <p>
            This deletes your data in this browser and your copy on the server. Other devices keep
            what they have.
          </p>
          <p class="acts">
            <button type="button" class="button" onClick={remove}>
              Yes, delete all
            </button>
            <button type="button" class="act" ref={keep} onClick={() => ask(false)}>
              Keep my data
            </button>
          </p>
        </>
      ) : (
        <button type="button" class="act" onClick={() => ask(true)}>
          Delete all
        </button>
      )}
      <p role="status">{said}</p>
    </section>
  )
}
