// Read the Posting behind one link. This file is loaded only when a link is read, with the
// code for the job boards and for HTML.
import { askBoard, type BoardJob, boardJob } from '../lib/boards.ts'
import type { Found } from '../lib/found.ts'
import { forbidsBots } from '../lib/search.ts'
import { fetchPage, inWords, tinyfishKey } from './tinyfish.ts'

export type Reading = { found: Found } | { sorry: string }

const PASTE = 'Copy the text of the posting and paste it into the page Check a posting.'
const GONE = 'The company no longer offers this opening.'

async function fromBoard(job: BoardJob): Promise<Reading> {
  const { address, posting } = askBoard(job)
  try {
    const response = await fetch(address, { credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (response.status === 404) return { sorry: GONE }
    if (!response.ok) throw new Error(`${response.status}`)
    const found = posting(await response.json())
    return found ? { found: { ...found, hasPage: true } } : { sorry: GONE }
  } catch {
    return { sorry: `The job board did not give this posting. ${PASTE}` }
  }
}

const PAGE_ERRORS: Record<string, string> = {
  login_required: 'This page needs a sign-in, and Patra does not sign in.',
  bot_blocked: 'This site does not let a tool read it.',
  page_not_found: 'The page is not there any more.',
}

export async function readLink(link: string): Promise<Reading> {
  const url = new URL(link)
  const job = boardJob(url)
  if (job) return fromBoard(job)
  if (forbidsBots(link)) return { sorry: `This site does not let a tool read it. ${PASTE}` }
  if (!tinyfishKey.value) {
    return {
      sorry: `Patra cannot open this site. ${PASTE} With a TinyFish key, saved on the page Search the web, Patra can read it.`,
    }
  }
  try {
    const page = await fetchPage(url.href)
    if ('error' in page) {
      return {
        sorry: `${PAGE_ERRORS[page.error] ?? 'TinyFish could not read this page.'} ${PASTE}`,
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
