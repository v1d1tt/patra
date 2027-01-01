import { useEffect, useState } from 'preact/hooks'
import YOUNG from '../data/companies.json'
import { slidesOf } from '../lib/deck.ts'
import { draftPack } from '../lib/draft-pack.ts'
import { HOOKS, type Hook } from '../lib/hook.ts'
import { KINDS, marked, type Sentence, swapped } from '../lib/letter.ts'
import { check, type Finding } from '../lib/letter-check.ts'
import { afterState, dayOf, toolStep } from '../lib/next-step.ts'
import type { ListedOpening } from '../lib/opening.ts'
import { starter } from '../lib/starter.ts'
import type { Letter } from '../lib/vault.ts'
import { judge } from '../lib/verdict.ts'
import { HookFinder } from './hook-finder.tsx'
import { startLetter } from './letters.ts'
import { Pick } from './profile-line.tsx'
import { list, loadList } from './shared-list.ts'
import { changeApplication, saveLetter, track, tracked, vault } from './vault.ts'
import { dayName } from './words.ts'

/** The Opening that the Letter is about, when the Shared List is on this page. */
const openingOf = ({ opening }: Letter) =>
  list.value.is === 'ready' ? list.value.now.openings.find(({ url }) => url === opening) : undefined

/** The question that the Posting leaves open, or the plain question for a company without one. */
function questionOf(opening: ListedOpening | undefined): string {
  if (!opening) return 'Would you take an intern for this?'
  const { reasons } = judge(opening.facts, vault.value.profile, new Date(), opening.read)
  const question = reasons.find(reason => reason.question)?.question
  if (!question) return `Who reads the applications for the ${opening.title} role?`
  return `About the ${opening.title} role: ${question.charAt(0).toLowerCase()}${question.slice(1)}`
}

/** One Letter: its Hook, its text with a mark on each sentence, and what to fix. */
export function LetterEditor({ letter }: { letter: Letter }) {
  const { profile, letters } = vault.value
  const [finding, find] = useState(letter.hook === null)
  useEffect(() => {
    if (letter.opening) loadList()
  }, [letter.opening])
  const opening = openingOf(letter)
  const question = questionOf(opening)
  const save = (part: Partial<Letter>) => saveLetter({ ...letter, ...part })

  const use = async (hook: Hook) => {
    const isNew = letter.text === ''
    // The first text asks what the Opening leaves open, so the list must be there.
    if (isNew && letter.opening && !opening) await loadList()
    const question = questionOf(openingOf(letter))
    save({ hook, ...(isNew && starter({ ...letter, hook, question }, profile)) })
    find(false)
  }
  const startAgain = (kind: Letter['kind']) => {
    if (letter.hook)
      save({ kind, ...starter({ ...letter, kind, hook: letter.hook, question }, profile) })
  }
  return (
    <>
      <p class="small">
        <a href="/write">All letters</a>
      </p>
      <h1 class="say letter-to">
        <Pick
          label="Kind of letter"
          value={letter.kind}
          from={Object.entries(KINDS).map(([id, { name }]) => [id, name] as const)}
          onPick={picked => {
            const kind = picked as Letter['kind']
            const { hook, text } = letter
            // The text that the tool made changes with the kind. Your own words stay.
            const isOfTool = hook && text === starter({ ...letter, hook, question }, profile).text
            if (isOfTool) startAgain(kind)
            else save({ kind })
          }}
        />{' '}
        to{' '}
        <input
          class="pick who"
          aria-label="First name of the person"
          placeholder="who?"
          maxLength={60}
          value={letter.to}
          onChange={event => {
            const to = event.currentTarget.value.trim()
            const first = to.split(/\s+/)[0]
            save({ to, text: first ? letter.text.replace('[first name]', first) : letter.text })
          }}
        />{' '}
        at {letter.company}
      </h1>
      {!letter.to && <Who company={letter.company} />}
      {finding || !letter.hook ? (
        <HookFinder company={letter.company} site={letter.site} now={letter.hook} onUse={use} />
      ) : (
        <>
          <p class="hook">
            <b>{HOOKS[letter.hook.kind].name}.</b>{' '}
            <a href={letter.hook.url} target="_blank" rel="noopener">
              {letter.hook.fact}
            </a>{' '}
            <button type="button" class="act small" onClick={() => find(true)}>
              Change the Hook
            </button>
          </p>
          <div class="split desk">
            <Text letter={letter} onSave={save} onStartAgain={() => startAgain(letter.kind)} />
            <aside class="stack">
              <Findings findings={check(letter, profile, letters)} company={letter.company} />
              <AskAssistant pack={() => draftPack(letter, profile, question, opening)} />
            </aside>
          </div>
          <Send letter={letter} onSave={save} />
        </>
      )}
    </>
  )
}

/** Where to find the person. The tool never guesses an address. */
function Who({ company }: { company: string }) {
  const people = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${company} engineer`)}`
  return (
    <p class="quiet">
      Write to a founder, or to the engineer who owns the part that you write about.{' '}
      <a href={people} target="_blank" rel="noopener">
        Look for them on LinkedIn
      </a>
      , or read who wrote the post or the code. Patra never guesses an address.
    </p>
  )
}

/** The mark of each sentence, behind the text that the Student types. */
function Marks({ text, lines }: { text: string; lines: Sentence[][] }) {
  return text.split('\n').map((raw, n) => {
    let at = 0
    const parts = (lines[n] ?? []).map((sentence, m) => {
      const start = raw.indexOf(sentence.text, at)
      const before = raw.slice(at, start)
      at = start + sentence.text.length
      // A sentence without an end is not ready, so it has no strike yet.
      const isOpen = sentence.mark === 'anyone' && !/[.?!:)\]]$/.test(sentence.text)
      return (
        <span key={m}>
          {before}
          <span class={isOpen ? '' : sentence.mark}>{sentence.text}</span>
        </span>
      )
    })
    return (
      <span key={n}>
        {parts}
        {raw.slice(at)}
        {'\n'}
      </span>
    )
  })
}

interface TextProps {
  letter: Letter
  onSave: (part: Partial<Letter>) => void
  onStartAgain: () => void
}

function Text({ letter, onSave, onStartAgain }: TextProps) {
  const [swap, setSwap] = useState(false)
  const { text, kind, company, subject } = letter
  const lines = marked(letter, vault.value.profile)
  const other = YOUNG.companies.find(({ name }) => name !== company)?.name ?? ''
  const sentences = lines.flat().filter(({ mark }) => mark !== 'frame')
  const theirs = sentences.filter(({ mark }) => mark === 'theirs').length
  const words = sentences.flatMap(({ text: part }) => part.split(/\s+/)).length
  const size =
    kind === 'email'
      ? `${words} words`
      : kind === 'deck'
        ? `${slidesOf(text).length} slides`
        : `${text.length} characters`
  return (
    <div class="text">
      {kind === 'email' && (
        <label class="field">
          <span>Subject</span>
          <input
            value={subject}
            maxLength={200}
            onInput={event => onSave({ subject: event.currentTarget.value })}
          />
        </label>
      )}
      {swap ? (
        <div class="paper swap">{swapped(text, company, other)}</div>
      ) : (
        <div class="paper">
          <div class="marks" aria-hidden="true">
            <Marks text={text} lines={lines} />
          </div>
          <textarea
            aria-label={`Text of the ${KINDS[kind].name}`}
            aria-describedby="marks-say"
            value={text}
            maxLength={10_000}
            spellcheck
            onInput={event => onSave({ text: event.currentTarget.value })}
          />
        </div>
      )}
      <p id="marks-say" class="small">
        {swap ? (
          <>This is your letter to {other}. Does it still make sense? Then it is a mass mail.</>
        ) : (
          <>
            {size}. {KINDS[kind].limit}. {theirs} of {sentences.length} sentences{' '}
            {theirs === 1 ? 'is' : 'are'} true for {company} only. They are{' '}
            <span class="theirs">yellow</span>. A <span class="anyone">red line</span> means that
            the sentence could go to anyone.
          </>
        )}
      </p>
      <p class="acts small">
        <button type="button" class="act" aria-pressed={swap} onClick={() => setSwap(!swap)}>
          {swap ? `Back to ${company}` : `Read it with the name of ${other}`}
        </button>
        <button
          type="button"
          class="act"
          onClick={() => {
            if (confirm('Start the text again? Your words in it go away.')) onStartAgain()
          }}
        >
          Start the text again
        </button>
      </p>
      {kind === 'deck' && <Slides text={text} />}
    </div>
  )
}

/** A small picture of each slide. */
function Slides({ text }: { text: string }) {
  return (
    <ol class="slides">
      {slidesOf(text).map(({ title, lines }, n) => (
        <li key={n}>
          <b>{title}</b>
          {lines.map((line, m) => (
            <span key={m}>{line}</span>
          ))}
        </li>
      ))}
    </ol>
  )
}

function Findings({ findings, company }: { findings: Finding[]; company: string }) {
  const of = (weight: Finding['weight']) => findings.filter(finding => finding.weight === weight)
  const musts = of('must')
  const tips = of('tip')
  const Lines = ({ lines }: { lines: Finding[] }) => (
    <ul class="others">
      {lines.map(({ text }) => (
        <li key={text}>{text}</li>
      ))}
    </ul>
  )
  return (
    <div class="stack findings">
      <h2>{musts.length ? 'Fix before you send' : `Only ${company} can get this letter`}</h2>
      {musts.length > 0 && <Lines lines={musts} />}
      {tips.length > 0 && (
        <>
          <h3>Make it better</h3>
          <Lines lines={tips} />
        </>
      )}
      {vault.value.profile.proofs.length === 0 && (
        <p>
          Patra does not know what you made. <a href="/you">Add it once</a>, and each new letter has
          it.
        </p>
      )}
    </div>
  )
}

/** Copy a text, and say that it is done. */
function Copy({ text, children }: { text: () => string; children: string }) {
  const [state, set] = useState<'idle' | 'done' | 'failed'>('idle')
  return (
    <button
      type="button"
      class="button"
      aria-live="polite"
      onClick={() =>
        navigator.clipboard.writeText(text()).then(
          () => set('done'),
          () => set('failed'),
        )
      }
    >
      {state === 'done' ? 'Copied' : state === 'failed' ? 'Your browser did not copy it' : children}
    </button>
  )
}

/** The Draft Pack for the Student's own Assistant. */
function AskAssistant({ pack }: { pack: () => string }) {
  return (
    <div class="stack">
      <h3>Let your Assistant write it</h3>
      <p>
        The Draft Pack has the Hook, your facts and the rules. Paste it into{' '}
        <a href="https://claude.ai/new" target="_blank" rel="noopener">
          Claude
        </a>{' '}
        or{' '}
        <a href="https://chatgpt.com/" target="_blank" rel="noopener">
          ChatGPT
        </a>
        . Then paste the best answer here, and change it until it sounds like you.
      </p>
      <Copy text={pack}>Copy the Draft Pack</Copy>
    </div>
  )
}

function Send({ letter, onSave }: Pick<TextProps, 'letter' | 'onSave'>) {
  const { kind, subject, text, to, company, sentOn, site, opening, hook } = letter
  const mail = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text.replaceAll('\n', '\r\n'))}`
  if (sentOn) {
    return (
      <section class="part stack">
        <h2>Sent on {dayName(sentOn)}</h2>
        <p>
          No answer after 6 days? Write once more, with something new. Your{' '}
          <a href="/track">list</a> keeps the day.
        </p>
        <div class="send">
          <button
            type="button"
            class="button"
            onClick={() => startLetter({ kind, to, company, site, opening })}
          >
            Write again with a new Hook
          </button>
          <button type="button" class="act" onClick={() => onSave({ sentOn: null })}>
            I did not send it
          </button>
        </div>
      </section>
    )
  }
  const sent = () => {
    const today = dayOf(new Date())
    onSave({ sentOn: today })
    const url = opening ?? site ?? `https://www.google.com/search?q=${encodeURIComponent(company)}`
    const known = tracked(url)
    // Something that waits in the list as 'To do' is now sent.
    if (known?.state === 'saved') changeApplication(known.id, afterState(known, 'applied', today))
    track({
      kind: opening ? 'internship' : 'company',
      title: `${KINDS[kind].name}: ${hook?.fact ?? ''}`,
      company,
      url,
      state: 'applied',
      next: toolStep('applied', 0, null, today),
    })
  }
  return (
    <section class="part send">
      <h2 class="hidden">Send it</h2>
      {kind === 'deck' ? (
        <MakeDeck text={text} company={company} />
      ) : (
        <Copy text={() => text}>Copy the text</Copy>
      )}
      {kind === 'email' && <a href={mail}>Open it in your mail app</a>}
      <button type="button" class="act" onClick={sent}>
        I sent it
      </button>
    </section>
  )
}

/** The slides as a file. The maker of the file is large, so it loads on the click. */
function MakeDeck({ text, company }: { text: string; company: string }) {
  const [picture, setPicture] = useState<File | null>(null)
  const [state, set] = useState<'idle' | 'making' | 'failed'>('idle')
  const make = async () => {
    set('making')
    try {
      const { makeDeck } = await import('./deck-file.ts')
      await makeDeck(slidesOf(text), company, vault.value.profile.name, picture)
      set('idle')
    } catch {
      set('failed')
    }
  }
  return (
    <div class="stack">
      <label class="field">
        <span>A picture for the first slide, if you have one</span>
        <input
          type="file"
          accept="image/png,image/jpeg"
          onChange={event => setPicture(event.currentTarget.files?.[0] ?? null)}
        />
      </label>
      <button type="button" class="button" disabled={state === 'making'} onClick={make}>
        {state === 'making' ? 'Making' : 'Make the PowerPoint file'}
      </button>
      {state === 'failed' && <p role="alert">The file was not made. Try a smaller picture.</p>}
    </div>
  )
}
