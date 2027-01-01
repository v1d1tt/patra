import GENERIC from '../data/generic-phrases.json'
import { HOOKS } from './hook.ts'
import { KINDS } from './letter.ts'
import type { ListedOpening, Opening } from './opening.ts'
import type { Profile } from './profile.ts'
import { freeTime } from './starter.ts'
import type { Letter } from './vault.ts'
import { judge } from './verdict.ts'

const SHAPE: Record<Letter['kind'], string> = {
  email: 'An email: a subject of 2 to 7 words, then 60 to 110 words.',
  note: 'A LinkedIn note of at most 200 characters, with spaces.',
  message: 'A LinkedIn message of less than 400 characters, with spaces.',
  deck: 'The text of 4 or 5 slides. An empty line starts a new slide. The first line of a slide is its title. At most 40 words on a slide. Slide 1 is the Hook, then how I know it, my first two weeks there, my proof, and the question with my free time.',
}

/** The question that the Posting leaves open, or the plain question for a company without one. */
export function questionOf(opening: ListedOpening | undefined, profile: Profile): string {
  if (!opening) return 'Would you take an intern for this?'
  const { reasons } = judge(opening.facts, profile, new Date(), opening.read)
  const question = reasons.find(reason => reason.question)?.question
  if (!question) return `Who reads the applications for the ${opening.title} role?`
  return `About the ${opening.title} role: ${question.charAt(0).toLowerCase()}${question.slice(1)}`
}

/** The proof lines of a posting, each one only once. */
const proofLines = (opening: Opening) => [
  ...new Set(Object.values(opening.facts).map(fact => fact.line)),
]

/** One text block for the Student's own Assistant, which writes the Letter from it. */
export function draftPack(
  letter: Letter,
  profile: Profile,
  question: string,
  opening?: Opening,
): string {
  const { kind, company, site, to, hook } = letter
  const part = (title: string, lines: (string | 0 | false | null | undefined)[]) =>
    [`# ${title}`, ...lines.filter(Boolean)].join('\n')
  return [
    `Write a first message from me, a student, to ${to || 'a person'} at ${company}. Use only the facts below. Do not invent a fact, a number, a name or a link. If a fact is missing, ask me before you write.`,
    part('What to write', [
      SHAPE[kind],
      'Give me 3 different ones. Each one starts with the Hook, but in another way.',
    ]),
    part('The Hook', [
      hook && `${HOOKS[hook.kind].name}: ${hook.fact}`,
      hook?.url && `Link: ${hook.url}`,
      hook?.on && `Date: ${hook.on}`,
    ]),
    part('The company', [
      `${company}${site ? `, ${site}` : ''}`,
      opening && `Their posting: ${opening.title}, ${opening.url}`,
      ...(opening ? proofLines(opening).map(line => `The posting says: '${line}'`) : []),
    ]),
    part('About me', [
      profile.name && `Name: ${profile.name}`,
      profile.graduates && `I finish my degree in ${profile.graduates}. I live in ${profile.home}.`,
      freeTime(profile),
      ...profile.proofs.map(({ what, url }) => `I made: ${what} ${url}`),
      profile.about,
    ]),
    part('Rules', [
      '- The first sentence is about them, never about me. It is true only for this company.',
      `- Name ${company}. Say what I would do about the Hook, in one sentence.`,
      '- One proof with its link. Choose the one that is closest to the Hook.',
      `- One question at the end, for example: ${question}`,
      '- Short, plain words. No praise, no long dash, no exclamation mark.',
      `- Never use: ${GENERIC.filter(phrase => phrase.includes(' '))
        .slice(0, 30)
        .join('; ')}.`,
      '- Test each sentence: if it is also true for another company, cut it.',
    ]),
    `Give me only the ${KINDS[kind].name === 'Slides' ? 'slides' : 'text'}, ready to paste.`,
  ].join('\n\n')
}
