/* Checks of data from outside, used by more than one Source. */
import { Parser } from 'htmlparser2'
import { z } from 'zod'

export const text = z.string().nullish()
export const link = z.url({ protocol: /^https$/ })

/** The items that have the right shape. One strange item does not stop the read. */
export function each<T>(items: unknown, shape: z.ZodType<T>): T[] {
  return z
    .array(z.unknown())
    .parse(items)
    .flatMap(item => shape.safeParse(item).data ?? [])
}

/** '2026-12-31T20:50:29Z' to '2026-12-31'. Nothing when it is not a date. */
export function day(value: string | number | null | undefined): string | null {
  const time = new Date(value ?? Number.NaN)
  return Number.isNaN(time.getTime()) ? null : time.toISOString().slice(0, 10)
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
