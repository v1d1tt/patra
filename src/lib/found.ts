/*
  A Found Posting: one that the Student brings from another place. The same rules read it as
  the Postings of the Shared List.
*/
import { readFacts } from './facts.ts'
import type { Facts, RawPosting } from './opening.ts'
import { placeInText } from './place.ts'
import { linesOfText } from './text.ts'

export interface Found extends Pick<RawPosting, 'title' | 'company' | 'place' | 'pay'> {
  /** Where the Student applies. `null`: the text gives no link. */
  url: string | null
  lines: string[]
  closesOn: string | null
  /** The link is the apply page of the company itself. */
  hasPage: boolean
}

export function factsOf({ title, lines, place, pay }: Found): Facts {
  const said = title ? [title, ...lines] : lines
  return { ...readFacts(said, place ?? placeInText(lines)), ...(pay && { pay }) }
}

const CHAT = /(wa\.me|whatsapp\.com|t\.me|telegram\.me)\//i

export function pasted(text: string): Found {
  const lines = linesOfText(text)
  const links = text.match(/https?:\/\/[^\s<>"'’”)\]]+/gi) ?? []
  const own = links.map(link => link.replace(/[.,;:!?]+$/, '')).find(link => !CHAT.test(link))
  return {
    title: '',
    company: '',
    url: own && URL.canParse(own) ? own : null,
    lines,
    closesOn: null,
    hasPage: false,
  }
}

/** The address, when all that the Student pasted is one link. */
export function linkIn(text: string): string | null {
  const word = text.trim()
  if (
    !/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(:\d+)?\/\S*$/i.test(word) &&
    !/^https?:\/\/\S+$/i.test(word)
  ) {
    return null
  }
  const address = /^https?:/i.test(word) ? word : `https://${word}`
  return URL.canParse(address) ? address : null
}
