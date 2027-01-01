import type { Hook } from './hook.ts'
import type { Profile } from './profile.ts'
import type { Letter } from './vault.ts'

interface Start {
  kind: Letter['kind']
  to: string
  company: string
  hook: Hook
  /** The one question of the Letter. */
  question: string
}

const month = (text: string) =>
  new Date(`${text}-01T00:00:00Z`).toLocaleString('en', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

/** 'I am free 20 hours a week now, and full time from May 2027 to July 2027.' */
export function freeTime({ termHours, breakFrom, breakTo }: Profile): string {
  const full = `full time from ${month(breakFrom)} to ${month(breakTo)}`
  return termHours > 0
    ? `I am free ${termHours} hours a week now, and ${full}.`
    : `I am free ${full}.`
}

/** One full sentence: a capital at the start, a stop at the end. */
const sentence = (text: string) =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}${/[.?!]$/.test(text) ? '' : '.'}`

/**
 * The first text of a Letter: the true parts that the tool knows, and a gap for each part that
 * only the Student knows. The check does not pass while a gap is open.
 */
export function starter(
  { kind, to, company, hook, question }: Start,
  profile: Profile,
): Pick<Letter, 'subject' | 'text'> {
  const person = to.trim().split(/\s+/)[0] || '[first name]'
  const name = profile.name || '[your name]'
  const [proof] = profile.proofs
  const made = proof
    ? `${sentence(`I made ${proof.what}`)} ${proof.url}`
    : '[One thing that you made, one result, and its link.]'
  const fact = sentence(hook.fact)
  const idea = `[One sentence: what you would do about it at ${company}.]`

  if (kind === 'note') return { subject: '', text: `Hi ${person}, ${fact} ${idea} ${question}` }
  if (kind === 'message') {
    return {
      subject: '',
      text: [`Hi ${person},`, `${fact} ${hook.url}`, idea, made, question].join('\n'),
    }
  }
  if (kind === 'deck') {
    const slides = [
      [fact, hook.url],
      ['How I know', '[What you did, in 2 short lines.]', '[A number that they can check.]'],
      [`My first two weeks at ${company}`, '[Days 1 to 3]', '[Week 1]', '[Week 2]'],
      ['Proof that I can do it', made],
      [question, freeTime(profile), name],
    ]
    return { subject: '', text: slides.map(lines => lines.join('\n')).join('\n\n') }
  }
  return {
    subject: '[2 to 7 words, one of them from your Hook]',
    text: [
      `Hi ${person},`,
      `${fact} ${hook.url}`,
      idea,
      made,
      `${freeTime(profile)} ${question}`,
      name,
    ].join('\n\n'),
  }
}
