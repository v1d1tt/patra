import GENERIC from '../data/generic-phrases.json'
import { names } from './hook.ts'
import type { Profile } from './profile.ts'
import type { Letter } from './vault.ts'

export const KINDS: Record<Letter['kind'], { name: string; limit: string }> = {
  email: { name: 'Email', limit: '60 to 110 words work best' },
  note: { name: 'LinkedIn note', limit: 'LinkedIn allows 200' },
  message: { name: 'LinkedIn message', limit: 'Fewer than 400 work best' },
  deck: { name: 'Slides', limit: '3 to 5 work best, with at most 40 words on each' },
}

/**
 * Who a sentence is about.
 * theirs: it has the Hook in it, so it is true only for this company.
 * named: it has the name of the company and more, but the tool cannot tell if it is true.
 * yours: the Student's own work or time.
 * ask: the question.
 * frame: the greeting, the title of a slide, and the name at the end.
 * anyone: it could go to any company.
 */
export type Mark = 'theirs' | 'named' | 'yours' | 'ask' | 'frame' | 'anyone'
export interface Sentence {
  text: string
  mark: Mark
}

const COMMON = new Set(
  `about after again also another because been before being between both could does doing done each
  even every first found from give good great have here into just like made make many more most
  much need only other over really same should show shows some such than that their them then there
  these they this those through very want wants were what when where which while will with without
  would your yours team company product work works working people using used user users help build
  built building code software engineer engineering developer intern internship student students
  project projects time week weeks month months year years today release released version update
  open issue issues added adds support fixed full-time part-time open-source real-time hands-on
  long-term came across love like admire believe think know feel mission vision values culture
  industry future exciting excited impressed inspired amazing awesome incredible`.split(/\s+/),
)
export const LINK = /https?:\/\/[^\s)]+|\b[\w-]+(\.[\w-]+)+\/[^\s)]*/gi
/** The Student's free time: a month or a number of hours. */
export const WHEN =
  /\b(january|february|march|april|may|june|july|august|september|october|november|december|summer)\b|\b\d+ hours\b/i
const GREETING =
  /^(hi|hey|hello|dear|good (morning|afternoon|evening))\b[^.?!]{0,40}!?$|^\p{Lu}[\p{L}'’-]*( \p{Lu}[\p{L}'’-]*)?,$/iu

const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' })
/** Small letters and plain quotes. The length stays the same. */
export const plain = (text: string) =>
  text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').toLowerCase()
export const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length

/** Words that carry the meaning of a text, without their endings. */
function keyWords(text: string): string[] {
  const words = plain(text.replace(LINK, ' ')).match(/[\p{L}\p{N}][\p{L}\p{N}.%+-]*/gu) ?? []
  const kept = words
    .map(word => word.replace(/[.-]+$/, ''))
    .filter(word => /\d/.test(word) || (word.length >= 4 && !COMMON.has(word)))
    .map(word => (word.length > 5 ? word.replace(/(ing|ed|es|s)$/, '') : word))
  return [...new Set(kept)]
}

/** 'v2.1', '87%' or 'quill-js' is enough on its own. '40' or '2027' is not. */
const isRare = (word: string) => (/\d/.test(word) && /\D/.test(word)) || /.-./.test(word)

/** Two texts speak about the same thing: two words that carry meaning, or one rare word. */
export function sameThing(a: string, b: string): boolean {
  const words = new Set(keyWords(b))
  const common = keyWords(a).filter(word => words.has(word))
  // '40 hours in 2027' and '40 questions in 2027' share only numbers.
  const hasWord = common.some(word => /\p{L}/u.test(word))
  return (common.length >= 2 && hasWord) || common.some(isRare)
}

/** The phrases of a mass mail that are in a text, as they stand there. */
export function genericPhrases(text: string): string[] {
  return GENERIC.filter(phrase => names(plain(text), phrase)).map(phrase => {
    const at = plain(text).indexOf(phrase)
    return text.slice(at, at + phrase.length)
  })
}

/** Split a Letter into lines of sentences, each with its mark. */
export function marked(
  { kind, text, hook, company }: Pick<Letter, 'kind' | 'text' | 'hook' | 'company'>,
  { proofs }: Profile,
): Sentence[][] {
  // The name alone is no Hook: every mass mail has it.
  const fact = plain(hook?.fact ?? '').replaceAll(plain(company), ' ')
  const mark = (sentence: string): Mark => {
    if (hook && (sentence.includes(hook.url) || sameThing(sentence, fact))) return 'theirs'
    if (sentence.endsWith('?')) return 'ask'
    if (sentence.match(LINK) || WHEN.test(sentence)) return 'yours'
    if (proofs.some(({ what }) => sameThing(sentence, what))) return 'yours'
    const isDetailed = keyWords(sentence).length > 3 && genericPhrases(sentence).length === 0
    return names(sentence, company) && isDetailed ? 'named' : 'anyone'
  }

  const lines = text.split('\n').map(line => line.trim())
  const firstLine = lines.findIndex(Boolean)
  const lastFull = lines.findLastIndex(line => /[.?!:)\]]$/.test(line) || line.match(LINK))
  const isFrame = (line: string, n: number) => {
    if (n === firstLine) return GREETING.test(line)
    if (/[.?!:\]]$/.test(line) || line.match(LINK)) return false
    const isSlideTitle = kind === 'deck' && lines[n - 1] === ''
    return isSlideTitle || wordCount(line) <= (n > lastFull ? 5 : 3)
  }
  return lines.map((line, n) => {
    if (line === '') return []
    if (isFrame(line, n)) return [{ text: line, mark: 'frame' }]
    return [...segmenter.segment(line)].map(({ segment }) => {
      const sentence = segment.trim()
      return { text: sentence, mark: mark(sentence) }
    })
  })
}

/** The same Letter to another company. What is still true in it is generic. */
export function swapped(text: string, company: string, other: string): string {
  const name = company.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return company ? text.replace(new RegExp(name, 'gi'), other) : text
}
