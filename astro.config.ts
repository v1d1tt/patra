import node from '@astrojs/node'
import preact from '@astrojs/preact'
import vercel from '@astrojs/vercel'
import { defineConfig, fontProviders } from 'astro/config'

const onVercel = Boolean(process.env.VERCEL)

// The page may talk only to these sites. The Student's own TinyFish key goes
// straight from the browser to TinyFish (docs/adr/0001).
const talksTo = [
  "'self'",
  'https://api.github.com',
  'https://hn.algolia.com',
  'https://agent.tinyfish.ai',
  'https://api.search.tinyfish.ai',
  'https://api.fetch.tinyfish.ai',
  // The job boards, for one link that the Student gives on the page Check a posting.
  'https://api.ashbyhq.com',
  'https://boards-api.greenhouse.io',
  'https://api.lever.co',
  'https://apply.workable.com',
]

export default defineConfig({
  site: 'https://getpatra.vercel.app',
  // All pages are made in the build. Only the routes in src/pages/api run on a server.
  // The tests run the real build on a plain Node server.
  adapter: onVercel
    ? vercel({ maxDuration: 120, staticHeaders: true })
    : node({ mode: 'standalone', staticHeaders: true }),
  integrations: [preact()],
  devToolbar: { enabled: false },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        `connect-src ${talksTo.join(' ')}`,
        "img-src 'self' data:",
        "font-src 'self'",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ],
    },
  },
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Anek Latin',
      cssVariable: '--font-anek',
      fallbacks: ['system-ui', 'sans-serif'],
      options: {
        variants: [
          { weight: '400 800', style: 'normal', src: ['./src/assets/fonts/anek-latin.woff2'] },
          {
            weight: '400 800',
            style: 'normal',
            src: ['./src/assets/fonts/anek-rupee.woff2'],
            unicodeRange: ['U+20B9'],
          },
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: 'Anek Devanagari',
      cssVariable: '--font-anek-deva',
      fallbacks: ['system-ui', 'sans-serif'],
      options: {
        variants: [
          { weight: '400 800', style: 'normal', src: ['./src/assets/fonts/anek-devanagari.woff2'] },
        ],
      },
    },
  ],
  vite: {
    define: {
      // A fresh clone runs without a database server: PGlite is Postgres inside Node.
      // On Vercel this is false, so the build leaves PGlite out.
      __LOCAL_DB__: JSON.stringify(!onVercel),
    },
  },
})
