import type { Fact, License, Place } from '../../lib/opening.ts'

/** One Posting as its Source gives it, before the Reader looks at the words. */
export interface RawPosting {
  /** The id of the Posting inside its Source. It stays the same on each read. */
  key: string
  title: string
  company: string
  companyUrl: string | null
  url: string
  /** The text, line by line. See src/lib/text.ts. No line: Patra has not read the text. */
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
  license?: License
  /**
   * Read all internships that the Source has now, part by part. `keep` names a start of keys
   * that could not be read this time, so that their Openings stay.
   */
  read(signal: AbortSignal, keep: (start: string) => void): AsyncIterable<RawPosting[]>
}
