import type { Hook } from './hook.ts'
import type { Step } from './next-step.ts'
import { emptyProfile, type Profile } from './profile.ts'

export const STATES = {
  saved: 'To do',
  applied: 'Sent',
  talking: 'Talking',
  offer: 'Offer',
  closed: 'Closed',
} as const
export type State = keyof typeof STATES

/**
 * The most that each text of a Vault may hold. The check of a Vault and the inputs of the pages
 * use the same numbers, so that the pages cannot write what the check refuses.
 */
export const MOST = {
  title: 500,
  company: 300,
  url: 2048,
  notes: 10_000,
  step: 200,
  proofs: 10,
  what: 200,
  about: 5000,
  country: 100,
  /** The person who gets a Letter. */
  to: 320,
  subject: 1000,
  letter: 50_000,
  /** The one sentence of a Hook. */
  fact: 1000,
}

/** One Opening, Program or Prospect that the Student acts on. */
export interface Application {
  /** The same as `url`, so that the same Opening on two devices is one record. */
  id: string
  kind: 'internship' | 'program' | 'company'
  title: string
  company: string
  url: string
  /** The id in the Shared List, when it came from there. */
  from: string | null
  state: State
  closesOn: string | null
  /** What to do next, and on which day. */
  next: Step | null
  /** How often the Student wrote again after it was sent. */
  followUps: number
  notes: string
  changedAt: number
}

/** The first message to one company. */
export interface Letter {
  id: string
  kind: 'email' | 'note' | 'message' | 'deck'
  company: string
  /** The company's own site. */
  site: string | null
  /** The address of the Opening that the Letter is about. */
  opening: string | null
  /** The person who gets it. */
  to: string
  hook: Hook | null
  subject: string
  text: string
  /** The day on which the Student sent it. */
  sentOn: string | null
  changedAt: number
}

/** All that one Student keeps. It is open only in the Student's own browser. */
export interface Vault {
  profile: Profile
  profileChangedAt: number
  applications: Application[]
  letters: Letter[]
  /** Removed records, by id, with the time. They stop an old copy from coming back. */
  removed: Record<string, number>
}

export function emptyVault(): Vault {
  return {
    profile: emptyProfile(),
    profileChangedAt: 0,
    applications: [],
    letters: [],
    removed: {},
  }
}

/** Fill what an older or partial copy does not have. */
export function completeVault(part: Partial<Vault>): Vault {
  const empty = emptyVault()
  const applications = (part.applications ?? []).map(one => ({
    ...one,
    id: one.url,
    followUps: one.followUps ?? 0,
  }))
  return { ...empty, ...part, applications, profile: { ...empty.profile, ...part.profile } }
}
