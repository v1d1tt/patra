import type { Hook } from './hook.ts'
import { emptyProfile, type Profile } from './profile.ts'

export const STATES = {
  saved: 'To do',
  applied: 'Sent',
  talking: 'Talking',
  offer: 'Offer',
  closed: 'Closed',
} as const
export type State = keyof typeof STATES

/** One Opening, Program or Prospect that the Student acts on. */
export interface Application {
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
  next: { on: string; what: string } | null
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
  return { ...empty, ...part, profile: { ...empty.profile, ...part.profile } }
}
