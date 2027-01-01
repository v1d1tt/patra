import { OTHER_WORK, workOf } from './work.ts'

/** A company that asks for people on Hacker News, with the first line of its post. */
export interface Hirer {
  company: string
  line: string
  url: string
  /** The line names students, interns or people without experience. */
  forStudents: boolean
}

const OPEN =
  /\b(world-?wide|global(ly)?|anywhere|any (country|location|time ?zone)|all time ?zones|india|bengaluru|bangalore|hyderabad|pune|mumbai|delhi|apac)\b/i
const REGION = '(us|usa|u\\.s\\.?|uk|eu|europe|canada|north america|emea|latam|americas)'
/** 'US only', 'anywhere in the US', and 'Worldwide: US / Canada', which is not the world. */
const LIMITED = new RegExp(
  `\\b${REGION}\\b[^|]{0,12}\\bonly\\b|\\b(world-?wide|global(ly)?|anywhere)(:| \\(| in| within) ?(the )?${REGION}\\b`,
  'i',
)
const STUDENT =
  /\b(intern|interns|internships?|students?|trainees?|new[- ]?grads?|graduates?|juniors?|apprentices?|part[- ]?time)\b/i

const ENTITIES: Record<string, string> = { quot: '"', amp: '&', lt: '<', gt: '>' }

/**
 * The first line of a post as plain text. Hacker News sends a few tags and entities only, so this
 * page does not need the HTML reader of the server. The result is shown as text, never as HTML.
 */
function firstLine(html: unknown): string {
  const [first = ''] = String(html ?? '').split('<p>')
  return first
    .replace(/<[^>]*>/g, '')
    .replace(/&#x([\da-f]{1,5});/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/&(quot|amp|lt|gt);/g, (_, name) => ENTITIES[name] ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

const hitsOf = (answer: unknown): Record<string, unknown>[] => {
  const hits = (answer as { hits?: unknown } | null)?.hits
  return Array.isArray(hits) ? hits : []
}

/** The thread 'Who is hiring?' of this month. The answer comes from hn.algolia.com. */
export function newestThread(answer: unknown): { id: number; title: string } | null {
  const hit = hitsOf(answer).find(({ title }) => /who is hiring\?/i.test(String(title)))
  return hit ? { id: Number(hit.objectID), title: String(hit.title).replace('Ask HN: ', '') } : null
}

/** A post that names only work such as sales, or that pays nothing but a commission. */
function isForOthers(line: string): boolean {
  const isTech = line
    .split(/[|,]/)
    .some(part => workOf(part).length > 0 || /\b(engineer|developer)/i.test(part))
  return /\bcommission[- ]only\b/i.test(line) || (!isTech && OTHER_WORK.test(line))
}

/** Posts of that thread whose first line is open to the world or to India, students first. */
export function hirers(answer: unknown, thread: number): Hirer[] {
  const found = hitsOf(answer).flatMap(hit => {
    const line = firstLine(hit.comment_text)
    const company = line.split('|')[0]?.trim() ?? ''
    const isPost = hit.parent_id === thread && line.includes('|') && company.length <= 60
    if (!isPost || !OPEN.test(line) || LIMITED.test(line) || isForOthers(line)) return []
    const url = `https://news.ycombinator.com/item?id=${encodeURIComponent(String(hit.objectID))}`
    return [{ company, line, url, forStudents: STUDENT.test(line) }]
  })
  return found.sort((a, b) => Number(b.forStudents) - Number(a.forStudents))
}
