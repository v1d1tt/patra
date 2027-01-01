import type { Letter } from '../lib/vault.ts'
import { saveLetter } from './vault.ts'

/** Start a Letter to a company, and open it on the page Write. Any page can call this. */
export function startLetter(part: Pick<Letter, 'company'> & Partial<Letter>) {
  const letter: Letter = {
    kind: 'email',
    site: null,
    opening: null,
    to: '',
    hook: null,
    subject: '',
    text: '',
    sentOn: null,
    ...part,
    id: crypto.randomUUID(),
    changedAt: 0,
  }
  saveLetter(letter)
  location.assign(`/write#${letter.id}`)
}
