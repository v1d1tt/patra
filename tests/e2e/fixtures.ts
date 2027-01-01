/*
  Every browser test fails on a console error, on an uncaught error of a page and on a message of
  the Content Security Policy. A test that makes an error on purpose names the message.
*/
import { type BrowserContext, test as base, expect } from '@playwright/test'

export { expect }

interface Errors {
  /** This error must happen, and it does not fail the test. The text ends with the address. */
  expect(message: RegExp): void
}

export const test = base.extend<{ errors: Errors }>({
  errors: [
    async ({ browser }, use, info) => {
      const seen: string[] = []
      const expected: RegExp[] = []
      // Also the contexts that a test makes by itself.
      const watch = (context: BrowserContext) => {
        context.on('console', message => {
          if (message.type() !== 'error') return
          seen.push(`${message.text()} ${message.location().url}`)
        })
        context.on('weberror', error => seen.push(`uncaught: ${error.error().message}`))
        // A browser blocks some things quietly, so the page says each one.
        context.addInitScript(() =>
          document.addEventListener('securitypolicyviolation', event =>
            console.error(`forbidden: ${event.violatedDirective} ${event.blockedURI}`),
          ),
        )
      }
      browser.on('context', watch)
      await use({ expect: message => expected.push(message) })
      browser.off('context', watch)

      expect(seen.filter(error => !expected.some(message => message.test(error)))).toEqual([])
      if (info.status === 'skipped') return
      const missing = expected.filter(message => !seen.some(error => message.test(error)))
      expect(missing.map(String), 'an expected error did not happen').toEqual([])
    },
    { auto: true },
  ],
})
