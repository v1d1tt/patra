import { getCollection } from 'astro:content'
import type { APIRoute } from 'astro'
import { PRIVATE_PAGES } from '../data/pages.ts'

// Made in the build from the pages that exist, so that a new page is never forgotten.
export const GET: APIRoute = async ({ site }) => {
  const files = Object.keys(import.meta.glob('./*.astro'))
  const pages = files
    .map(file => file.slice('./'.length, -'.astro'.length))
    .map(name => (name === 'index' ? '/' : `/${name}`))
    .filter(path => path !== '/404' && !PRIVATE_PAGES.includes(path))
  const guide = (await getCollection('guide')).map(({ id }) => `/guide/${id}`)
  const urls = [...pages, ...guide]
    .sort()
    .map(path => `  <url><loc>${new URL(path, site).href}</loc></url>`)
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`,
    { headers: { 'content-type': 'application/xml' } },
  )
}
