import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

test('each route of the server has a row in the table', () => {
  const table = readFileSync('docs/security/endpoints.md', 'utf8')
  const rows = [...table.matchAll(/^\| `([^`]+)`\s*\| (\w+)\s*\|/gm)].map(
    row => `${row[2]} ${row[1]}`,
  )
  // A route runs on the server when its file says so: /api, /.well-known and /mcp.
  const routes = readdirSync('src/pages', { recursive: true, encoding: 'utf8' })
    .filter(file => file.endsWith('.ts'))
    .flatMap(file => {
      const code = readFileSync(`src/pages/${file}`, 'utf8')
      // Without this line the build makes a file, like the sitemap.
      if (!code.includes('export const prerender = false')) return []
      const path = `/${file.replace(/\.ts$/, '').replace(/\/index$/, '')}`
      return [...code.matchAll(/export const (GET|POST|PUT|PATCH|DELETE|ALL)\b/g)].map(
        method => `${method[1]} ${path}`,
      )
    })
  expect(routes.length).toBeGreaterThan(0)
  expect(rows.sort()).toEqual(routes.sort())
})
