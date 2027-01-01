import { expect, test } from 'vitest'
import { z } from 'zod'
import data from '../../src/data/programs.json' with { type: 'json' }
import { KINDS, type Program, when } from '../../src/lib/program.ts'

const line = z.string().min(1)
const fact = <T extends z.ZodType>(value: T) => z.strictObject({ value, line }).optional()
const range = z.tuple([z.number(), z.number()]).refine(([from, to]) => from <= to)
const day = z.iso.date()

// The same shape as `Program`. The type check below fails when the two drift apart.
const program = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: line,
  organiser: line,
  kind: z.enum(Object.keys(KINDS) as [Program['kind']]),
  url: z.url({ protocol: /^https$/ }),
  datesUrl: z.url({ protocol: /^https$/ }).optional(),
  checkedOn: day,
  read: z.boolean(),
  opens: z.union([day, z.string().regex(/^\d{4}-\d{2}$/)]).nullable(),
  closes: day.nullable(),
  usual: z.int().min(1).max(12).nullable(),
  anyTime: z.boolean(),
  pay: line.nullable(),
  place: line.nullable(),
  length: line.nullable(),
  needs: line.nullable(),
  note: line.nullable(),
  check: z.strictObject({ text: line, line }).nullable(),
  ownWords: z.strictObject({ line: line.nullable() }).nullable(),
  facts: z.strictObject({
    place: fact(
      z.strictObject({
        mode: z.enum(['remote', 'hybrid', 'on site']),
        countries: z.array(line),
        cities: z.array(line),
      }),
    ),
    students: fact(z.boolean()),
    batch: fact(range),
    year: fact(range),
    degree: fact(z.enum(['bachelor', 'master', 'phd'])),
    experience: fact(z.number()),
    college: fact(z.literal(true)),
    permit: fact(z.enum(['needed', 'helped'])),
    hours: fact(range),
    months: fact(range),
    starts: fact(z.string().regex(/^\d{4}-\d{2}$/)),
    pay: fact(z.enum(['paid', 'unpaid'])),
  }),
})

const programs = z.array(program).parse(data) satisfies object[] as Program[]

test('each program has its own id, and its own address for Track', () => {
  expect(new Set(programs.map(one => one.id)).size).toBe(programs.length)
  expect(new Set(programs.map(one => one.url)).size).toBe(programs.length)
})

test('a page that was not read gives no fact, no date and no condition', () => {
  const unread = programs.filter(one => !one.read)
  expect(unread.length).toBeGreaterThan(0)
  for (const one of unread) {
    expect(one, one.id).toMatchObject({ facts: {}, check: null, opens: null, closes: null })
  }
})

test('each program opens before it closes', () => {
  for (const one of programs) {
    if (one.opens && one.closes) expect(one.opens < one.closes, one.id).toBe(true)
  }
})

test('the words of the tool are about every student, not about one', () => {
  // A Proof Line is the page's own text, so it may say 'second year' or 'my'.
  const ours = JSON.stringify(programs, (key, value) => (key === 'line' ? undefined : value))
  expect(ours).not.toMatch(/second year|second-year|verdict|\bI\b|\bmy\b/i)
})

const days = (from: string, count: number) =>
  Array.from({ length: count }, (_, i) =>
    new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10),
  )

test('on no day of 2027 and 2028 does the page show an old date as a coming one', () => {
  const all = days('2027-01-01', 731)
  expect(all.at(-1)).toBe('2028-12-31')
  for (const today of all) {
    for (const one of programs) {
      const now = when(one, today)
      const at = `${one.id} on ${today}`
      expect(now.closesOn ?? today, at).toSatisfy((date: string) => date >= today)
      expect(now.applyOn >= today, at).toBe(true)
      if (/\b(left|Closes|Opens) /.test(now.text)) {
        const shown = now.text.match(/\d{4}/g) ?? []
        expect(
          shown.every(year => year >= today.slice(0, 4)),
          at,
        ).toBe(true)
      }
      if (one.closes && today > one.closes) expect(now.text, at).toContain('dates are over')
    }
  }
})
