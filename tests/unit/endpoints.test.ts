import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

test('each route of the server has a row in the table', () => {
  const table = readFileSync('docs/security/endpoints.md', 'utf8')
  const rows = [...table.matchAll(/^\| `([^`]+)`\s*\| (\w+)\s*\|/gm)].map(
    row => `${row[2]} ${row[1]}`,
  )
  // A route of the server is each .ts file of the pages: /api, /.well-known and /mcp.
  const routes = readdirSync('src/pages', { recursive: true, encoding: 'utf8' })
    .filter(file => file.endsWith('.ts'))
    .flatMap(file => {
      const code = readFileSync(`src/pages/${file}`, 'utf8')
      const path = `/${file.replace(/\.ts$/, '').replace(/\/index$/, '')}`
      return [...code.matchAll(/export const (GET|POST|PUT|PATCH|DELETE|ALL)\b/g)].map(
        method => `${method[1]} ${path}`,
      )
    })
  expect(routes.length).toBeGreaterThan(0)
  expect(rows.sort()).toEqual(routes.sort())
})
