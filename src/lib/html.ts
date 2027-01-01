/*
  HTML to text. It is apart from text.ts, so that a page loads the HTML reader only when it
  gets HTML.
*/
import { Parser } from 'htmlparser2'
import { linesOfText } from './text.ts'

const BLOCK = new Set(
  'address article blockquote br dd div dl dt fieldset footer h1 h2 h3 h4 h5 h6 header hr li main ol p pre section table td th tr ul'.split(
    ' ',
  ),
)
const HIDDEN = new Set(['script', 'style', 'template'])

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

/** '&lt;p&gt;' to '<p>': for HTML that a Source sends as text. */
export function unescapeHtml(html: string): string {
  let out = ''
  new Parser({
    ontext(words) {
      out += words
    },
  }).end(html)
  return out
}
