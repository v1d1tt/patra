// What a Letter needs before it goes out. Fixed rules: no model reads the Letter.
import { slidesOf } from './deck.ts'
import { names } from './hook.ts'
import {
  genericPhrases,
  LINK,
  marked,
  plain,
  type Sentence,
  sameThing,
  WHEN,
  wordCount,
} from './letter.ts'
import type { Profile } from './profile.ts'
import type { Letter } from './vault.ts'

export interface Finding {
  /** must: fix it before you send. tip: it helps. */
  weight: 'must' | 'tip'
  text: string
}

interface View {
  letter: Letter
  profile: Profile
  others: Letter[]
  /** The first line, when it is a greeting. */
  greeting: string | undefined
  /** All sentences without the greeting and the name at the end. */
  body: Sentence[]
  links: string[]
}

const must = (text: string): Finding => ({ weight: 'must', text })
const tip = (text: string): Finding => ({ weight: 'tip', text })
const textOf = (sentences: Sentence[]) => sentences.map(({ text }) => text).join(' ')

const GAP = /\[[^\]]*\]|\{\{.*?\}\}|<(name|company)>|\bTODO\b|\bXXX\b|_{3,}/i

function gaps({ letter: { kind, subject, text } }: View) {
  return (kind === 'email' ? [subject, text] : [text]).flatMap(part => {
    const gap = part.match(GAP)?.[0]
    return gap ? [must(`Fill the gap ${gap}.`)] : []
  })
}

const NO_NAME =
  /\b(hi|hey|hello|dear|good|morning|afternoon|evening|sir|madam|hiring|manager|recruiter|team|there|all|everyone|or|and|the)\b/g

function greetsOnePerson({ greeting, letter: { company } }: View) {
  if (greeting === undefined) return []
  const name = plain(greeting).replaceAll(plain(company), '').replace(NO_NAME, '')
  if (/\p{L}/u.test(name)) return []
  return [must(`Write to one person by name. '${greeting}' reads like a mass mail.`)]
}

const ABOUT_ME =
  /^(i am|i['’]m|my name|this is|i came across|i saw your|i have been|i['’]ve been|as an?|hope)\b/i

function startsWithHook({ body: [first] }: View) {
  if (!first || first.mark === 'theirs') return []
  if (ABOUT_ME.test(first.text)) return [must('Start with them, not with you.')]
  return [must('Start with your Hook. Your first sentence could go to any company.')]
}

function namesCompany({ letter: { text, company } }: View) {
  return names(text, company) ? [] : [must(`Name ${company} in the text.`)]
}

function hasNoPhrase({ letter: { subject }, body }: View) {
  return genericPhrases(`${subject} ${textOf(body)}`).map(phrase => {
    const say = phrase.includes(' ') ? must : tip
    return say(`Cut '${phrase}'. It is in every mass mail.`)
  })
}

function hasRightSize({ letter: { kind, text }, body }: View) {
  const words = wordCount(textOf(body))
  if (kind === 'note' && text.length > 200) {
    return [must(`LinkedIn allows 200 characters in a note. You have ${text.length}.`)]
  }
  if (kind === 'message' && text.length > 400) {
    const say = text.length > 800 ? must : tip
    return [say(`Cut it to 400 characters. It has ${text.length}.`)]
  }
  if (kind === 'email' && words > 120) {
    const say = words > 200 ? must : tip
    return [say(`Cut it to 110 words. It has ${words}.`)]
  }
  if (kind === 'email' && words < 40) return [tip('Say a little more. 60 to 110 words work best.')]
  return []
}

function asksOnce({ body }: View) {
  const questions = body.filter(({ text }) => text.endsWith('?')).length
  if (questions === 0) return [must('Ask one question that they can answer in one line.')]
  return questions > 1 ? [tip(`Ask one thing. You ask ${questions}.`)] : []
}

/** Hooks of these kinds link to the Student's own work. */
const OWN_WORK = ['bug', 'number', 'fix', 'built']

function showsWork({ letter: { kind, hook }, links }: View) {
  const own = links.filter(link => link !== hook?.url || OWN_WORK.includes(hook.kind))
  if (kind === 'note' || own.length > 0) return []
  return [must('Add one link to something that you made.')]
}

/** The part of five-word runs in `a` that is also in `b`. */
function sameness(a: string, b: string): number {
  const runs = (text: string) => {
    const words = plain(text).match(/[\p{L}\p{N}']+/gu) ?? []
    return new Set(words.slice(4).map((_, n) => words.slice(n, n + 5).join(' ')))
  }
  const mine = [...runs(a)]
  const other = runs(b)
  return mine.length < 5 ? 0 : mine.filter(run => other.has(run)).length / mine.length
}

function isNew({ letter: { id, company }, others, body }: View) {
  // Your own work and your free time may be the same in each Letter.
  const core = textOf(body.filter(({ mark }) => mark !== 'yours' && mark !== 'ask'))
  // An email and a note to one company may share text, until one of them is sent.
  const twin = others.find(
    other =>
      other.id !== id &&
      (other.company !== company || other.sentOn !== null) &&
      sameness(core, other.text) > 0.5,
  )
  return twin
    ? [must(`It is nearly the same as your letter to ${twin.company}. Write a new one.`)]
    : []
}

function isAllTheirs({ letter: { company }, body }: View) {
  const loose = body.flatMap(({ text, mark }, n) =>
    n > 0 && mark === 'anyone' && !GAP.test(text) ? [String(n + 1)] : [],
  )
  if (loose.length === 0) return []
  if (loose.length === 1) {
    return [
      tip(`Sentence ${loose[0]} could go to any company. Cut it, or make it about ${company}.`),
    ]
  }
  const numbers = new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(loose)
  return [
    tip(`Sentences ${numbers} could go to any company. Cut them, or make them about ${company}.`),
  ]
}

function hasSubject({ letter: { kind, subject, company, hook } }: View) {
  if (kind !== 'email') return []
  if (!subject) return [must('Write a subject of 2 to 7 words.')]
  if (/quick question|application|opportunity|^(hello|hi)$/i.test(subject)) {
    return [must('Change the subject. It says nothing about them.')]
  }
  const found: Finding[] = []
  const fact = new Set(plain(hook?.fact ?? '').split(/\W+/))
  const isTheirs =
    names(subject, company) ||
    sameThing(subject, hook?.fact ?? '') ||
    plain(subject)
      .split(/\W+/)
      .some(word => word.length > 4 && fact.has(word))
  if (!isTheirs) found.push(tip('Put a word from your Hook in the subject.'))
  if (wordCount(subject) > 7) found.push(tip('Cut the subject to 7 words.'))
  return found
}

function hasGoodSlides({ letter: { kind, text } }: View) {
  if (kind !== 'deck') return []
  const slides = slidesOf(text)
  const long = slides.flatMap(({ title, lines }, n) => {
    const words = wordCount([title, ...lines].join(' '))
    return words > 40 ? [tip(`Slide ${n + 1} has ${words} words. Cut it to 40.`)] : []
  })
  const isRight = slides.length >= 3 && slides.length <= 5
  return isRight ? long : [tip(`Use 3 to 5 slides. You have ${slides.length}.`), ...long]
}

function readsWell({ letter: { kind, text }, links }: View) {
  const when: [boolean, string][] = [
    [kind !== 'note' && !WHEN.test(text), 'Say when you are free, with months or hours.'],
    [
      /\breferral\b|\brefer me\b/i.test(text),
      'Do not ask a stranger for a referral. Ask about the work.',
    ],
    [
      kind === 'email' && /\battach(ed|ment)\b/i.test(text),
      'Link to your work. Many people do not open a file from a stranger.',
    ],
    [
      /[–—]/.test(text),
      'Use a comma or a full stop. Many readers take a long dash as a sign of AI text.',
    ],
    [links.length > 2, `Keep one or two links. You have ${links.length}.`],
    [
      links.some(link => /\b(docs|drive)\.google\.com/i.test(link)),
      'Open your Google link in a private window. It must work without a login.',
    ],
  ]
  return when.flatMap(([is, text]) => (is ? [tip(text)] : []))
}

const NUMBER = /\d[\d.,]*\d%?|\d%?/g

/** A number that is in neither the Hook nor the Profile may be invented, above all by an AI. */
function hasKnownNumbers({ letter: { text, hook }, profile }: View) {
  const { proofs, graduates, termHours, breakFrom, breakTo } = profile
  const sources = [hook?.fact, ...proofs.map(({ what }) => what), graduates, termHours, breakFrom]
  const known = new Set([...sources, breakTo].join(' ').match(NUMBER))
  const numbers = new Set(text.replace(LINK, ' ').match(NUMBER))
  return [...numbers]
    .filter(number => number.length > 1 && !known.has(number))
    .map(number => tip(`Is ${number} true? It is not in your Hook or your Proofs.`))
}

const RULES = [
  gaps,
  greetsOnePerson,
  startsWithHook,
  namesCompany,
  hasNoPhrase,
  hasSubject,
  asksOnce,
  showsWork,
  hasRightSize,
  isNew,
  isAllTheirs,
  hasGoodSlides,
  readsWell,
  hasKnownNumbers,
]

/** What to fix in a Letter, the most important first. `others` are the Student's other Letters. */
export function check(letter: Letter, profile: Profile, others: Letter[] = []): Finding[] {
  const sentences = marked(letter, profile).flat()
  const [first] = sentences
  const view: View = {
    letter,
    profile,
    others,
    greeting: first?.mark === 'frame' ? first.text : undefined,
    body: sentences.filter(({ mark }) => mark !== 'frame'),
    links: letter.text.match(LINK) ?? [],
  }
  const found = RULES.flatMap(rule => rule(view))
  return [...found.filter(isMust), ...found.filter(finding => !isMust(finding))]
}
const isMust = ({ weight }: Finding) => weight === 'must'
