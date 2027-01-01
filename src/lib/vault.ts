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

/** One message to one company. */
export interface Letter {
  id: string
  company: string
  kind: 'email' | 'note' | 'message' | 'deck'
  to: string
  subject: string
  text: string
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
