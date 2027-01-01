import { Refused } from './get.ts'
import type { RawPosting, Source } from './source.ts'

const KEEP_ANSWER = 120_000

/** A title or a field that names an internship. */
export const INTERN =
  /\b(intern|interns|internship|trainee|apprentice|co-?op|werkstudent\w*|working student)\b/i

/**
 * The answer for one key, kept for the length of a Refresh. A list that links to a board or
 * a page that was just read gets the same answer, so the host is asked once.
 */
export function shared<T>(read: (key: string, signal: AbortSignal) => Promise<T>) {
  const answers = new Map<string, { at: number; answer: Promise<T> }>()
  return (key: string, signal: AbortSignal): Promise<T> => {
    const old = answers.get(key)
    if (old && Date.now() - old.at < KEEP_ANSWER) return old.answer
    const answer = read(key, signal)
    answers.set(key, { at: Date.now(), answer })
    answer.catch(() => answers.delete(key))
    // Do not hold the text of all boards after the Refresh.
    setTimeout(() => answers.delete(key), KEEP_ANSWER).unref()
    return answer
  }
}

export interface System<Job> {
  id: string
  name: string
  home: string
  /** Token of each board, with the name of its company. */
  boards: Record<string, string>
  jobs(token: string, signal: AbortSignal): Promise<Job[]>
  isIntern(job: Job): boolean
  posting(job: Job, token: string, company: string): RawPosting
}

/** The internships of the company job pages of one system. */
export function boardSource<Job>(system: System<Job>): Source {
  const { id, name, home, boards, jobs, isIntern, posting } = system
  return {
    id,
    name,
    home,
    async *read(signal, keep) {
      const reads = Object.entries(boards).map(async ([token, company]) => {
        try {
          const all = await jobs(token, signal)
          return all.filter(isIntern).map(job => posting(job, token, company))
        } catch (cause) {
          // A board that is gone takes its Openings with it. Any other failure keeps them.
          if (!(cause instanceof Refused && cause.status === 404)) keep(`${token}/`)
          console.error(`${id} ${token}: ${cause instanceof Error ? cause.message : cause}`)
          return null
        }
      })
      let answered = 0
      for (const read of reads) {
        const postings = await read
        if (!postings) continue
        answered++
        yield postings
      }
      if (answered === 0) throw new Error('no board answered')
    },
  }
}
