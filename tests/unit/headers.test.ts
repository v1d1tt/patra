// The headers that the host adds. No local server reads vercel.json, so the file is read here.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const { headers } = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
  headers: { source: string; headers: { key: string; value: string }[] }[]
}
const has = (path: string, key: string) =>
  headers.some(
    rule =>
      new RegExp(`^${rule.source}$`).test(path) && rule.headers.some(header => header.key === key),
  )

// An app opens the page Connect in a window of its own. This header would cut the window from
// the app, and the app would not learn that the sign-in ended.
test('all pages but Connect keep their window away from other sites', () => {
  for (const path of ['/', '/you', '/write', '/api/connect', '/connected', '/guide/assistant']) {
    expect(has(path, 'Cross-Origin-Opener-Policy'), path).toBe(true)
  }
  expect(has('/connect', 'Cross-Origin-Opener-Policy')).toBe(false)
  expect(has('/connect/', 'Cross-Origin-Opener-Policy')).toBe(false)
  expect(has('/connect', 'X-Content-Type-Options')).toBe(true)
  expect(has('/connect', 'Referrer-Policy')).toBe(true)
})
