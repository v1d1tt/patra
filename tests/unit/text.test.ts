import { expect, test } from 'vitest'
import { linesOfHtml } from '../../src/lib/html.ts'
import { linesOfText } from '../../src/lib/text.ts'

test('each paragraph and list item is one line', () => {
  expect(
    linesOfHtml(
      '<h2>Who</h2><p>You study <b>computer</b> science.</p><ul><li>2029 batch</li><li>Remote</li></ul>',
    ),
  ).toEqual(['Who', 'You study computer science.', '2029 batch', 'Remote'])
})

test('code and markup never reach the text', () => {
  const lines = linesOfHtml(
    '<script>alert(1)</script><p>A &lt;b&gt; B &amp; C</p><style>p{}</style>',
  )
  expect(lines).toEqual(['A <b> B & C'])
})

test('a long paragraph becomes sentences, but short forms do not end one', () => {
  const long = `We hire students, e.g. from a B.Tech. program in India. ${'Tell us more about your work. '.repeat(8)}`
  expect(linesOfText(long)[0]).toBe('We hire students, e.g. from a B.Tech. program in India.')
})
