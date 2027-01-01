import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const FOLDER = new URL('../../src/guide/', import.meta.url)
const pages = readdirSync(FOLDER).map(file => {
  const [, head = '', body = ''] = readFileSync(new URL(file, FOLDER), 'utf8').split(/^---$/m)
  return { file, head, body }
})
/** The words a reader sees: a link counts as its text, not as its address. */
const words = (markdown: string) => markdown.replace(/\]\([^)]*\)/g, ']').match(/\S+/g) ?? []

test('each page of the guide has 250 to 600 words', () => {
  expect(pages.length).toBeGreaterThan(0)
  for (const { file, body } of pages) {
    expect(words(body).length, file).toBeGreaterThanOrEqual(250)
    expect(words(body).length, file).toBeLessThanOrEqual(600)
  }
})

test('each block with a source link says when the source was read', () => {
  for (const { file, body } of pages) {
    // A block is a paragraph or one line of a list.
    for (const block of body.split(/\n\s*\n|\n(?=- |\d\. )/)) {
      if (block.includes('](https://')) {
        expect(block, file).toMatch(/read 1 January 2027/)
      }
    }
  }
})

test('the guide keeps the plain style of the pages', () => {
  for (const { file, head, body } of pages) {
    expect(head + body, file).not.toMatch(/[—–·→"!]|\blater\b|coming soon|version 1/i)
  }
})

// A code block gets colors as inline styles, which the Content Security Policy blocks.
test('the guide has no code block', () => {
  for (const { file, body } of pages) expect(body, file).not.toMatch(/^(```| {4}\S)/m)
})
