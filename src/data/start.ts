/*
  What the start page shows: three invented postings and one invented letter. The page shows
  what the real Reader and the real letter check say about them. tests/unit/start.test.ts
  fails when a rule changes what the page says.
*/
import { readFacts } from '../lib/facts.ts'
import { type Mark, marked } from '../lib/letter.ts'
import type { Facts } from '../lib/opening.ts'
import { placeInText } from '../lib/place.ts'
import { emptyProfile } from '../lib/profile.ts'
import type { Letter } from '../lib/vault.ts'

export interface DemoPosting {
  title: string
  company: string
  place: string
  lines: string[]
  facts: Facts
}

const posting = (title: string, company: string, place: string, lines: string[]): DemoPosting => ({
  title,
  company,
  place,
  lines,
  facts: readFacts([title, company, place, ...lines], placeInText([place])),
})

export const POSTINGS = [
  posting('AI Engineering Intern', 'Quillbase', 'Location: Remote, India', [
    'You build small features with language models.',
    'You write tests for the code that you ship.',
    'You are studying computer science or a related field.',
    'Three months, 20 hours a week.',
    'Stipend: ₹40,000 a month.',
  ]),
  posting('Software Intern, Summer 2027', 'Tidemark', 'Location: Bengaluru', [
    'You work on the service that sends alerts to customers.',
    'You write Python and TypeScript.',
    'You read the logs when an alert is late.',
    'Open to students who graduate in 2027 or 2028.',
    'Two interviews, both on a video call.',
    'Stipend: ₹50,000 a month.',
  ]),
  posting('Backend Intern', 'Norrsken Labs', 'Location: Remote, worldwide', [
    'You help us move our database to a new design.',
    'You write one small service in Go.',
    'You know SQL and one server language.',
    'We review each pull request within a day.',
    'Stipend: $600 a month.',
  ]),
]

export const LETTER: Letter = {
  id: 'start',
  kind: 'email',
  company: 'Quillbase',
  site: null,
  opening: null,
  to: 'Maya',
  subject: '',
  hook: {
    kind: 'bug',
    fact: "A search for 'rate limit' shows the 2024 page first.",
    url: 'https://example.com/quillbase/docs',
    on: null,
  },
  text: [
    'Hi Maya,',
    'I came across your company and love your innovative work.',
    'A search for rate limit in the Quillbase docs shows the 2024 page first.',
    'I am a passionate and hard-working student.',
    'I built a docs search that ranks pages by release date: example.dev/search',
    'Can I send you the three changes that I would make first?',
  ].join('\n'),
  sentOn: null,
  changedAt: 0,
}

/** Why a sentence is struck or marked, by its place in the letter. */
const REASONS: Partial<Record<number, string>> = {
  1: 'Fits any company',
  2: 'Only Quillbase',
  3: 'Anyone says this',
}

export const SENTENCES: { text: string; mark: Mark; reason: string | undefined }[] = marked(
  LETTER,
  emptyProfile(),
)
  .flat()
  .map((sentence, at) => ({ ...sentence, reason: REASONS[at] }))
