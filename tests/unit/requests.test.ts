import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

// A site that never answers must not leave a page on 'Reading'.
test('each request of the browser has a time limit', () => {
  const folder = new URL('../../src/client/', import.meta.url)
  const calls = readdirSync(folder).flatMap(file => {
    const text = readFileSync(new URL(file, folder), 'utf8')
    return [
      ...text.matchAll(/\bfetch\((?:[^()]|\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))*\)/g),
    ].map(([call]) => ({ file, call }))
  })
  expect(calls.length).toBeGreaterThan(8)
  expect(calls.filter(({ call }) => !/\bsignal\b/.test(call))).toEqual([])
})
