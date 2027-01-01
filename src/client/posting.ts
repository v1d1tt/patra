// Read the Posting behind one link. This file is loaded only when a link is read, with the
// code for the job boards and for HTML.
import {
  askBoard,
  type BoardJob,
  type BoardNames,
  boardJob,
  isShortWorkable,
} from '../lib/boards.ts'
import type { Found } from '../lib/found.ts'
import { forbidsBots } from '../lib/search.ts'
import { fetchPage, inWords, tinyfishKey } from './tinyfish.ts'

export type Reading = { found: Found } | { sorry: string }

const GONE = 'The company no longer offers this opening.'

async function fromBoard(job: BoardJob, names: BoardNames, paste: string): Promise<Reading> {
  const { address, posting } = askBoard(job, names)
  try {
    const response = await fetch(address, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(20_000),
    })
    if (response.status === 404) return { sorry: GONE }
    if (!response.ok) throw new Error(`${response.status}`)
    const found = posting(await response.json())
    return found ? { found: { ...found, hasPage: true } } : { sorry: GONE }
  } catch {
    return { sorry: `The job board did not give this posting. ${paste}` }
  }
}

const PAGE_ERRORS: Record<string, string> = {
  login_required: 'This page needs a sign-in, and Patra does not sign in.',
  bot_blocked: 'This site does not let a tool read it.',
  page_not_found: 'The page is not there any more.',
}

/** `where`: where the Student pastes, in the words of the page that reads. */
export async function readLink(link: string, where: string, names: BoardNames): Promise<Reading> {
  const url = new URL(link)
  const paste = `Copy the text of the posting and paste it ${where}.`
  const job = boardJob(url)
  if (job) return fromBoard(job, names, paste)
  if (forbidsBots(link)) return { sorry: `This site does not let a tool read it. ${paste}` }
  if (!tinyfishKey.value) {
    if (isShortWorkable(url)) {
      return {
        sorry: `This short link does not name the company, so Patra cannot read it. Open the link, copy the address from the address bar, and paste it ${where}.`,
      }
    }
    return {
      sorry: `Patra cannot open this site. ${paste} With a TinyFish key, saved on the page Search the web, Patra can read it.`,
    }
  }
  try {
    const page = await fetchPage(url.href)
    if ('error' in page) {
      return {
        sorry: `${PAGE_ERRORS[page.error] ?? 'TinyFish could not read this page.'} ${paste}`,
      }
    }
    const { title, lines } = page
    return {
      found: { title, company: '', url: url.href, lines, closesOn: null, hasPage: false },
    }
  } catch (cause) {
    return { sorry: inWords(cause) }
  }
}
