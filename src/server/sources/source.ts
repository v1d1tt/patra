import type { License, RawPosting } from '../../lib/opening.ts'

export type { RawPosting }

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
