/*
  Signs of a trap in a Posting, from fixed rules. Each sign keeps the exact line. No sign does
  not mean that a Posting is safe, so no text of this file says so.
*/

export type Trap = 'fee' | 'chat' | 'comment' | 'mail' | 'company' | 'unpaid'

export interface Sign {
  trap: Trap
  /** The exact line. `null`: the sign is that no line says it. */
  line: string | null
  /** What to do. */
  text: string
}

const ADVICE: Record<Trap, string> = {
  fee: 'Do not pay. A real employer pays you.',
  chat: 'Ask for a company email address or an apply page before you send a document.',
  comment: 'Do not comment for a link. Find the opening on the site of the company.',
  mail: 'Anyone can make this address. Ask for an address of the company itself.',
  company: 'Ask for the name and the site of the company before you send anything.',
  unpaid: 'A certificate is not pay. Ask who reviews your work and what you keep.',
}

/** A line in parts, so that a 'no' in one part does not answer for another part. */
const clauses = (line: string) => line.split(/[;!?]|[.,]\s|\bbut\b/i)

const NO = /\b(no|not|never|without|zero|nil|free|don['’]?t|won['’]?t|doesn['’]?t)\b/i
/** 'Fee: nil', 'fee is not required', 'fees are covered'. */
const NOT_AFTER =
  /^\W*((is|are) )?(not (required|needed|charged|taken)|free|nil|none|zero|0\b|covered|waived|reimbursed)/i
/** The company pays it. */
const THEY_PAY = /\b(we (will )?(pay|cover)|reimburs\w*|covered|sponsor\w*)\b/i

const FEES = [
  /\b(registration|application|joining|enroll?ment|processing|verification|training|security|admin\w*|course|program\w*|certificat\w*|documentation|onboarding|interview)\s+(fees?|charges?|deposit)\b/i,
  /\b(refundable|security|caution) deposit\b/i,
  /\bfees?\s*[:–-]?\s*(₹|rs\.?|inr)\s?\d/i,
  /\b(you (will )?(have to |need to |must |should )?|(must|need to|have to|should|please|kindly) )pay\b[^.]{0,40}(₹|\brs\b|\binr\b|\$|\d{2,}|\bfees?\b|\bdeposit\b|\bcharges?\b)/i,
  /\b(complete|buy|purchase|take|join|enroll?(?: in)?) (a |an |our |the )?paid (training|course)\b/i,
]

function asksMoney(line: string): boolean {
  return clauses(line).some(clause =>
    FEES.some(rule => {
      const found = rule.exec(clause)
      if (!found) return false
      const before = clause.slice(0, found.index)
      const after = clause.slice(found.index + found[0].length)
      return !NO.test(before) && !NOT_AFTER.test(after) && !THEY_PAY.test(before)
    }),
  )
}

const CHAT_LINK = /\b(wa\.me|chat\.whatsapp\.com|api\.whatsapp\.com|t\.me|telegram\.me)\//i
const CHAT_APP = /\b(whatsapp|telegram)\b/i
const CHAT_NUMBER = /\b(whatsapp|telegram)\b[^\d+]{0,25}\+?\d[\d\s-]{8,}/i
/** The app is the subject of the work, not the way to apply. */
const CHAT_WORK =
  /\b(whatsapp|telegram)\s+(business\s+)?(api|integration|bots?|chatbots?|team|product|platform|marketing|automation|feature)/i
const CONTACT =
  /\b(apply|resume|cv|interested|contact (us|me|hr)|(dm|message|msg|ping|text) (us|me)|(send|share|drop) (us |me )?(your|the|ur))\b|^\W*(whatsapp|telegram) (us|me)\b/i

const asksChat = (line: string) =>
  CHAT_LINK.test(line) ||
  CHAT_NUMBER.test(line) ||
  clauses(line).some(
    clause => CHAT_APP.test(clause) && CONTACT.test(clause) && !CHAT_WORK.test(clause),
  )

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/
const PRIVATE_MAIL =
  /[\w.+-]+@(gmail|yahoo|ymail|outlook|hotmail|live|rediffmail|proton|protonmail|icloud|aol|yandex)\.[a-z]{2,3}\b/i
const WARNING = /\b(never|not|beware|fake|don['’]?t)\b/i
const PAGE = /\bhttps?:\/\/\S+|\bwww\.\S+/i

const privateMail = (line: string) => PRIVATE_MAIL.test(line) && !WARNING.test(line)

const FOR_IT = String.raw`\b(to (apply|get|receive|be (considered|shortlisted))|for (the )?(link|details|application))\b`
const COMMENT = [
  /\bcomment\s+(['"‘’“”]\s*\w|(interested|yes|link|below|your (e?mail|resume|cv|name))\b)/i,
  new RegExp(
    String.raw`\b(comment|repost|(like|share|tag) (this|the|our)|follow (us|me|the page|our (page|channel|account)))\b[^.]{0,60}${FOR_IT}`,
    'i',
  ),
  /\b(like,? (and |& )?(comment|repost|follow)|follow,? (and |& )?(comment|like|repost))\b/i,
]
const asksComment = (line: string) => COMMENT.some(rule => rule.test(line))

const UNPAID =
  /\bunpaid\b(?![- ](leave|time))|\bno (stipend|salary)\b|\b(stipend|salary)\s*[:–-]\s*(nil|none|no|zero|0)\b/i
const REWARD =
  /\b(certificates?|certification|exposure|letter of recommendation|lor|experience letter)\b/i
const IN_PLACE_OF_PAY = [
  /\b(stipend|salary|pay|compensation|remuneration)\s*[:–-]\s*(a |an |only )?(certificate|exposure|experience|lor\b|letter)/i,
  /\b(instead of|in place of|in lieu of) (a |any )?(stipend|pay|salary)\b/i,
]
const saysUnpaid = (line: string) =>
  clauses(line).some(clause => {
    const found = UNPAID.exec(clause)
    return found !== null && !/\bnot\b/i.test(clause.slice(0, found.index))
  })

function paidInPaper(lines: string[]): string | undefined {
  const direct = lines.find(line => IN_PLACE_OF_PAY.some(rule => rule.test(line)))
  if (direct) return direct
  if (!lines.some(saysUnpaid)) return undefined
  return lines.find(line => REWARD.test(line))
}

const HIDDEN_NAME = [
  /\b(a|an|one of the|our)\s+([\w-]+\s+){0,3}(reputed|leading|fast[- ]growing|well[- ]known|top|renowned|stealth)\b[^.]{0,30}\b(company|start-?up|mnc|firm|organi[sz]ation|client)\b/i,
  /\bcompany( name)?\s*[:–-]?\s*(is )?(confidential|not disclosed|will be (shared|disclosed))/i,
]
/** Words after 'at' or 'join' that are not the name of a company. */
const NOT_A_NAME = String.raw`(?!(our|the|a|an|this|us|whatsapp|telegram|linkedin|google|instagram|least)\b)`
const NAMED = [
  /\bcompany( name)?\s*[:–-]\s*(?!confidential|not disclosed)\S/i,
  new RegExp(String.raw`\b([Aa]bout|[Aa]t|[Jj]oin|@)\s+${NOT_A_NAME}\p{Lu}[\p{L}\d&.]+`, 'u'),
  /(?<![\p{L}])(?!(We|Company|Startup)\b)\p{Lu}[\p{L}\d&.]+ (is hiring|is looking|[Pp]vt\b|[Pp]rivate [Ll]imited|[Ll]td\b|LLP\b|Inc\b|[Tt]echnologies\b|[Ll]abs\b|[Ss]olutions\b)/u,
]
/** An address that a company has: its own site or mail, not a form, a chat or a short link. */
const OWN_ADDRESS = /(https?:\/\/|www\.|[\w.+-]+@)[\w.-]+\.[a-z]{2,}/gi
const ANYONE =
  /(wa\.me|whatsapp\.com|t\.me|telegram\.me|forms\.gle|google\.com|bit\.ly|tinyurl\.com|linkedin\.com|lnkd\.in|instagram\.com|internshala\.com|unstop\.com)$/i

const namesCompany = (line: string) =>
  NAMED.some(rule => rule.test(line)) ||
  (line.match(OWN_ADDRESS) ?? []).some(
    address => !ANYONE.test(address) && !PRIVATE_MAIL.test(address),
  )

/**
 * The signs of a trap, each kind once. `company`: the name that the source or the Student
 * gave. `hasPage`: the Posting has its own apply page, so a chat number is not the only way.
 */
export function findTraps(
  lines: string[],
  company: string,
  { hasPage = false }: { hasPage?: boolean } = {},
): Sign[] {
  const found: Sign[] = []
  const add = (trap: Trap, line: string | null) => found.push({ trap, line, text: ADVICE[trap] })
  const first = (trap: Trap, line: string | undefined) => {
    if (line !== undefined) add(trap, line)
  }

  first('fee', lines.find(asksMoney))
  const otherWay =
    hasPage || lines.some(line => EMAIL.test(line) || (PAGE.test(line) && !CHAT_LINK.test(line)))
  if (!otherWay) first('chat', lines.find(asksChat))
  first('comment', lines.find(asksComment))
  first('mail', lines.find(privateMail))
  if (!company.trim()) {
    const hidden = lines.find(line => HIDDEN_NAME.some(rule => rule.test(line)))
    if (hidden !== undefined) add('company', hidden)
    else if (!lines.some(namesCompany)) add('company', null)
  }
  first('unpaid', paidInPaper(lines))
  return found
}
