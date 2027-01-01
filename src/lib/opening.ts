/** The kinds of work that the tool looks for. */
export const WORK = {
  ai: 'AI',
  software: 'software',
  data: 'data',
  security: 'security',
} as const
export type Work = keyof typeof WORK

/**
 * One condition that a Posting states. `line` is the Proof Line: the exact words of the
 * Posting, or the source's own field, for example 'Open to: India'. A Fact without its
 * line does not exist.
 */
export interface Fact<T> {
  value: T
  line: string
}

export type Range = [from: number, to: number]

export interface Place {
  mode: 'remote' | 'hybrid' | 'on site'
  /** Countries that may apply, or where the office is. Empty means anywhere in the world. */
  countries: string[]
  /** Cities or offices, when the source names them. */
  cities: string[]
}

export type Degree = 'bachelor' | 'master' | 'phd'

export interface Facts {
  place?: Fact<Place>
  /** true: current students may apply. false: a finished degree is needed. */
  students?: Fact<boolean>
  /** Graduation years that may apply. */
  batch?: Fact<Range>
  /** Years of a bachelor's degree that may apply, 1 to 5. */
  year?: Fact<Range>
  /** The lowest degree that the student must study for, when a bachelor's is not enough. */
  degree?: Fact<Degree>
  /** Years of paid work that the posting asks for. */
  experience?: Fact<number>
  /** true: only certain colleges or courses may apply. The line names them. */
  college?: Fact<true>
  /** needed: you must already be allowed to work there. helped: the company arranges it. */
  permit?: Fact<'needed' | 'helped'>
  /** Hours in a week. Full time is 40. */
  hours?: Fact<Range>
  /** Length in months. */
  months?: Fact<Range>
  /** The first month, for example 2027-05. */
  starts?: Fact<string>
  pay?: Fact<'paid' | 'unpaid'>
}

export interface Opening {
  id: string
  title: string
  company: string
  companyUrl: string | null
  /** The page where the student applies. We never change it. */
  url: string
  /** The id of the Source. */
  source: string
  work: Work[]
  postedOn: string | null
  closesOn: string | null
  facts: Facts
}

/** One Posting as its Source gives it, before the Reader looks at the words. */
export interface RawPosting {
  /** The id of the Posting inside its Source. It stays the same on each read. */
  key: string
  title: string
  company: string
  companyUrl: string | null
  url: string
  /** The text, line by line. See text.ts. No line: Patra has not read the text. */
  lines: string[]
  /** Facts that the Source states in its own fields. */
  place?: Fact<Place>
  pay?: Fact<'paid' | 'unpaid'>
  postedOn: string | null
  closesOn: string | null
}

/** An Opening as the Shared List gives it. */
export interface ListedOpening extends Opening {
  /** Patra read the full text. When false, it has only the title and the place. */
  read: boolean
}

/** The license of a Source that asks for credit. */
export interface License {
  name: string
  url: string
}

export interface SourceState {
  id: string
  name: string
  home: string
  license?: License
  /** The time of the last good read. */
  readAt: string | null
  /** The earliest time of the next read. */
  nextAt: string | null
  /** Somebody asked for a read, and it runs now. */
  reading: boolean
}

/** What GET /api/openings returns. It is the same for every visitor. */
export interface SharedList {
  sources: SourceState[]
  openings: ListedOpening[]
}
