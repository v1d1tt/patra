import type { Fact, Place } from '../../lib/opening.ts'

/** One Posting as its Source gives it, before the Reader looks at the words. */
export interface RawPosting {
  /** The id of the Posting inside its Source. It stays the same on each read. */
  key: string
  title: string
  company: string
  companyUrl: string | null
  url: string
  /** The text, line by line. See src/lib/text.ts. */
  lines: string[]
  /** Facts that the Source states in its own fields. */
  place?: Fact<Place>
  pay?: Fact<'paid' | 'unpaid'>
  postedOn: string | null
  closesOn: string | null
}

export interface Source {
  id: string
  name: string
  home: string
  /** Read all internships that the Source has now, part by part. */
  read(signal: AbortSignal): AsyncIterable<RawPosting[]>
}
