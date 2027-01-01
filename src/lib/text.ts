import { Parser } from 'htmlparser2'

const BLOCK = new Set(
  'address article blockquote br dd div dl dt fieldset footer h1 h2 h3 h4 h5 h6 header hr li main ol p pre section table td th tr ul'.split(
    ' ',
  ),
)
const HIDDEN = new Set(['script', 'style', 'template'])

/** A dot after one of these does not end a sentence. */
const SHORT_FORM =
  /(?:\b(?:e\.g|i\.e|etc|vs|approx|no|inc|ltd|pvt|co|dr|mr|ms|st|b\.?\s?tech|b\.?\s?e|b\.?\s?sc|m\.?\s?tech|m\.?\s?sc|m\.?\s?s|b\.?\s?s|ph\.?\s?d|u\.s|u\.k)\.)$/i

const LONGEST_LINE = 200
const sentences = new Intl.Segmenter('en', { granularity: 'sentence' })

function tidy(line: string) {
  return line
    .replace(/\s+/g, ' ')
    .replace(/^[\s•·▪◦‣*–—-]+(?=\S)/, '')
    .trim()
}

function split(line: string): string[] {
  if (line.length <= LONGEST_LINE) return [line]
  const parts: string[] = []
  let open = ''
  for (const { segment } of sentences.segment(line)) {
    open += segment
    if (SHORT_FORM.test(open.trimEnd())) continue
    parts.push(open.trim())
    open = ''
  }
  if (open.trim()) parts.push(open.trim())
  return parts
}

/** Plain text of a posting, one line for each paragraph, list item or long sentence. */
export function linesOfText(text: string): string[] {
  return text.split('\n').map(tidy).filter(Boolean).flatMap(split)
}

/** The same for a posting that comes as HTML. The result is text only, never markup. */
export function linesOfHtml(html: string): string[] {
  let text = ''
  let hidden = 0
  const parser = new Parser({
    onopentagname(name) {
      if (HIDDEN.has(name)) hidden++
      if (BLOCK.has(name)) text += '\n'
    },
    onclosetag(name) {
      if (HIDDEN.has(name)) hidden--
      if (BLOCK.has(name)) text += '\n'
    },
    ontext(words) {
      if (!hidden) text += words.replace(/\s+/g, ' ')
    },
  })
  parser.end(html)
  return linesOfText(text)
}
