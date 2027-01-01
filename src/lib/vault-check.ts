// A Vault that comes from outside: a file, or a copy that was just unlocked. It is checked
// before use. Unknown keys are dropped. A field that is not here does not survive a copy, so
// each new field of a record must get a line here.

import { HOOKS, type Hook, type HookKind } from './hook.ts'
import { WORK, type Work } from './opening.ts'
import type { Profile, Proof } from './profile.ts'
import { type Application, type Letter, MOST, STATES, type State, type Vault } from './vault.ts'
import { z } from './zod.ts'

// zod builds its checks with `new Function`. The Content Security Policy forbids that.
z.config({ jitless: true })

const text = (most: number) => z.string().max(most)
const time = z.number().int().min(0).max(8_640_000_000_000_000)
const day = z.iso.date()
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)
const link = z.url({ protocol: /^https?$/ }).max(MOST.url)

/** An http or https link. The input of the page and the check of a file use the same rule. */
export const isLink = (value: string) => link.safeParse(value).success

const proof = z.object({ what: text(MOST.what), url: link }) satisfies z.ZodType<Proof>

const profile = z.object({
  degree: z.enum(['bachelor', 'master', 'phd']),
  graduates: z.number().int().min(1900).max(2200).nullable(),
  home: text(MOST.country),
  termHours: z.number().int().min(0).max(168),
  breakFrom: month,
  breakTo: month,
  breakPlace: z.enum(['remote', 'home', 'anywhere']),
  work: z.array(z.enum(Object.keys(WORK) as [Work, ...Work[]])).max(20),
  name: text(200),
  proofs: z.array(proof).max(MOST.proofs),
  about: text(MOST.about),
}) satisfies z.ZodType<Profile>

const step = z.object({
  on: day,
  what: text(MOST.step),
  kind: z.enum(['apply', 'write', 'close']).optional(),
  own: z.literal(true).optional(),
})

const application = z
  .object({
    id: text(MOST.url),
    kind: z.enum(['internship', 'program', 'company']),
    title: text(MOST.title),
    company: text(MOST.company),
    url: link,
    from: text(MOST.url).nullable(),
    state: z.enum(Object.keys(STATES) as [State, ...State[]]),
    closesOn: day.nullable(),
    next: step.nullable(),
    followUps: z.number().int().min(0).max(99),
    notes: text(MOST.notes),
    changedAt: time,
  })
  // The same Opening on two devices is one record.
  .transform(one => ({ ...one, id: one.url })) satisfies z.ZodType<Application>

const hook = z.object({
  kind: z.enum(Object.keys(HOOKS) as [HookKind, ...HookKind[]]),
  fact: text(MOST.fact),
  url: link,
  on: day.nullable(),
}) satisfies z.ZodType<Hook>

const letter = z.object({
  id: text(MOST.url),
  kind: z.enum(['email', 'note', 'message', 'deck']),
  company: text(MOST.company),
  site: link.nullable(),
  opening: link.nullable(),
  to: text(MOST.to),
  hook: hook.nullable(),
  subject: text(MOST.subject),
  text: text(MOST.letter),
  sentOn: day.nullable(),
  changedAt: time,
}) satisfies z.ZodType<Letter>

const vault = z.object({
  profile,
  profileChangedAt: time,
  applications: z.array(application).max(2000),
  letters: z.array(letter).max(2000),
  removed: z.record(text(MOST.url), time).refine(removed => Object.keys(removed).length <= 10_000),
}) satisfies z.ZodType<Vault>

/** The Vault in a value from outside, or null when it is not one. */
export const checkVault = (value: unknown): Vault | null => vault.safeParse(value).data ?? null
