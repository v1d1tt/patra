import type { Degree, Fact, Facts, Place, Range } from './opening.ts'

/** What one line states, or nothing. `title` is true for the first line of a Posting. */
type Rule<T> = (line: string, title: boolean) => T | undefined

interface Line {
  text: string
  title: boolean
  /** The line says what would be nice, or stands under such a heading. It asks for nothing. */
  soft: boolean
}

/** Some sites glue a heading to the next line: 'looking forPursuing a degree'. */
const GLUED = /([a-z:?.)])(?=(Pursuing|Currently|Enrolled)\b)/g

/** The value of the first rule that a line accepts. A rule before another is more exact. */
function find<T>(lines: Line[], ...rules: Rule<T>[]): Fact<T> | undefined {
  for (const rule of rules) {
    for (const { text, title } of lines) {
      const value = rule(text.replace(GLUED, '$1 '), title)
      if (value !== undefined) return { value, line: text }
    }
  }
  return undefined
}

const SOFT_HEADING =
  /^((nice|good)[- ]to[- ]haves?|preferred|bonus|desired|desirable|pluses|extra (credit|points)|brownie points|even better|(it'?s |would be )?a plus|what (will )?(makes?|sets?) you (stand out|apart))( (qualifications?|skills?|experience|requirements?|points?|if\b[^:]*))?\s*:?$/i
const HEADING =
  /^(minimum|basic|required|requirements?|qualifications?|eligibility|must[- ]haves?|what|who|responsibilit\w*|about|benefits?|perks|compensation|salary|education|location|duration|why|how|the role|our|job|key)\b[^.!]*$|:$/i
const SOFT_WORDS =
  /\b(preferr?ed|preferably|ideally|desirable|nice[- ]to[- ]have|good[- ]to[- ]have|bonus|advantage\w*|optional|(a|big|strong|definite) plus)\b|\bplus$|\bpreference (is |will be |shall be |may be )?(given|to)\b|\bgiv(e|es|ing) preference\b|\bwe (would )?prefer\b|\bespecially (interested|keen|looking)\b/i

function mark(lines: string[]): Line[] {
  let soft = false
  return lines.map((text, i) => {
    if (text.length <= 60) {
      if (SOFT_HEADING.test(text)) soft = true
      else if (HEADING.test(text)) soft = false
    }
    return { text, title: i === 0, soft: soft || SOFT_WORDS.test(text) }
  })
}

// Who studies now.

const LEVEL_WORD = String.raw`\b(degree|bachelor|master|b\.?\s?tech|m\.?\s?tech|b\.?e\b|b\.?\s?sc|m\.?\s?sc|bca\b|mca\b|b\.?s\b|m\.?s\b|ph\.?\s?d|doctora|undergrad|diploma|associate)`
/** Up to five words that describe the person, and that do not turn the sentence elsewhere. */
const WORDS = String.raw`(?:(?!(?:to|for|with|help|helps|serving|teach|teaching|our|that)\b)[\w'’,/()-]+\s+){0,5}?`
const PERSON = String.raw`(students?|undergraduates?)\b(?![- ](run|led|facing|success|experience|data|loans?|portal|app|community|engagement|degree|level|studies|coursework))(?! of (?!computer|engineering|b\.?\s?tech|science|technology|math|information))`

const STUDENT_NOW = [
  String.raw`\b(currently|actively) (enrolled|studying|pursuing|attending|working towards?)\b.{0,120}?(${LEVEL_WORD}|university|college|school|studies)`,
  "^(you are |you're |you’re )?currently (studying|enrolled in) (computer|software|engineering|mathematics|statistics|physics|information|data science)",
  String.raw`\b(you are|you're|you’re) (currently )?studying\b`,
  String.raw`\b(maintain|retain|keep) (your |a )?(active )?student status\b`,
  String.raw`\bor (a )?current (\w+ )?student\b|\bcurrent student (in|pursuing|studying)\b`,
  String.raw`\b(pursuing|studying for|working towards?|enrolled (in|at)|registered (in|at))\b[^.]{0,60}?${LEVEL_WORD}(?! of (excellence|autonomy|ownership))`,
  String.raw`\breturn(ing)? to (school|college|university|(your |their )?(studies|degree))\b`,
  String.raw`\b(be|remain) in school\b`,
  String.raw`\brising (freshm[ae]n|sophomores?|juniors?|seniors?)\b`,
  String.raw`\b(penultimate|pre-?final|final)[- ]year\b[^.]{0,30}?\b(student|undergrad\w*|b\.?\s?tech|b\.?e\b|degree|studies|study)`,
  String.raw`\b(expected (graduation|to graduate)|(graduation|degree) (date )?(is )?expected|plan(ning)? (on|to) graduat\w+)\b`,
  String.raw`\bgraduating\b[^.]{0,40}?\b20\d\d\b`,
  String.raw`\b(you are|you're|you’re|we are|we're|we’re|seeking|looking for|hiring|open to|welcomes?|ideal for|opportunity for|internship for|program(me)? for|must be|eligibility:?)\s+${WORDS}${PERSON}`,
  String.raw`^(an? )?(current |currently )?(motivated )?(college|university|undergraduate|engineering|graduate|bachelor['’]?s?|master['’]?s|b\.?\s?tech) students?\b(?=$| who| pursuing| studying| enrolled| or | and | in | with |[,.])`,
  String.raw`(?<!\b(help|helps|for|serve|serving|teach|teaching|with|our|of) )\bcurrent (college |university |undergraduate |engineering |graduate )?students\b`,
  String.raw`(?<!\b(help|helps|for|serve|serving|teach|teaching|with|our|of) )\bstudents? (who (is|are) )?(currently )?(pursuing|studying|enrolled|majoring)\b`,
  String.raw`(?<!non[- ])\b${PERSON}[^.]{0,120}?\b((can|may) apply|(eligible|welcome|encouraged) to apply)\b(?! (what|their|your|the|these|it|them|knowledge|skills)\b)`,
  String.raw`^\W{0,4}(open to )?(current )?students (or|and|&|/) (recent )?graduates\b`,
  String.raw`\bcurrently (enrolled|studying)\b[^.]{0,120}\b(related|similar|relevant|comparable) (field|discipline|major|subject|area|degree|course)\b`,
  String.raw`\bpursuit of (a |an |your )?(bachelor|master|undergraduate|b\.?\s?tech|(university |college )?degree in)`,
  String.raw`\bgraduation date (in|of|between)\b[^.]{0,40}?\b20\d\d\b`,
  String.raw`\b(b\.?\s?tech|b\.?e\.?|m\.?\s?tech|bca|mca)\b[^.]{0,20}?\bstudents\b`,
  String.raw`\bpursuing or (graduated|completed)\b`,
  String.raw`\benrolled as (a )?((full|part)[- ]time )?(\w+ )?student\b`,
  String.raw`\bstudents? [^.]{0,30}?\b(are|is) (welcome|eligible)\b`,
  String.raw`\b(internship|program(me)?|opportunity|position|role) is (open )?(only )?(for|to) (all )?([\w-]+ ){0,2}?students\b`,
  String.raw`\ba student or (a )?(recent )?graduate\b`,
  String.raw`\bcurrently in (college|university)\b`,
  String.raw`\b(current |active )?enrol?lment in (a |an |your )?[^.]{0,40}?${LEVEL_WORD}`,
  String.raw`\b(a |your )?degree in progress\b|\bpursuing a major\b`,
  String.raw`^students? in the field of\b|^(freshers|graduates) (and|or|\/) students\b`,
  // 'Pursuing graduation' is how India says 'studying for a bachelor's degree'.
  String.raw`\bpursuing (your |their )?((post[- ]?)?graduation|(the )?final (semester|year))\b`,
  String.raw`\b(b\.?\s?tech|bca|mca)\b[^.]{0,30}?\byear\b[^.]{0,30}?\bapply\b`,
].map(source => new RegExp(source, 'i'))

const NOT_NOW =
  /\bnot\b[^.]{0,30}\b(currently|enrolled|pursuing|students?)\b|\bstudents? (are|is) not\b/i
const DONE_ONLY =
  /\b(recent )?graduates? only\b|\bonly (recent )?graduates\b|\b(must|should) have (completed|finished|graduated|obtained|earned)( (a|an|your|their|the))?( [\w'’.]+){0,2}? (degree|graduation|bachelor'?s?|b\.?\s?tech|b\.?e\b|studies)|\bnot (open to|for) (current )?students\b|\bstudents are not (eligible|considered)\b|\b(must|should) have already graduated\b|\bmust have graduated\b(?! from (high|secondary))/i

/** A rate for undergraduates says that students work here. It does not open a PhD internship. */
const STUDENT_RATE = /\b(rate|pay|salary|stipend|compensation)\b[^.]{0,60}?\bfor (an? )?undergrad/i

const readStudent: Rule<true> = line =>
  !NOT_NOW.test(line) && [...STUDENT_NOW, STUDENT_RATE].some(rule => rule.test(line))
    ? true
    : undefined
const readDone: Rule<false> = line => (DONE_ONLY.test(line) ? false : undefined)

/** A line that admits students wins over none. Both together say nothing sure. */
function readStudents(lines: Line[]): Fact<boolean> | undefined {
  const now = find(lines, readStudent)
  const done = find(lines, readDone)
  if (now && done) return undefined
  return now ?? done
}

// Graduation years.

const GRADUATION =
  /\b(batch(es)?|yop|yog|grad(uate)? date|will graduate|graduat(e|es|ed|ing) from (a |an |your )?(university|college|school) (in|by|between)|passing year|year of passing|graduating|graduation|class of|pass(ing|ed)?[- ]?outs?|passing out|degree (is )?(expected|completion)|expected (degree )?completion|graduat(e|es|ed) (in|by|between|before|after|no)|to graduate|complet(e|ing|ion of) (your |the |a |their )?(degree|studies)|20\d\d (graduates|grads))\b/i
/** A label that is the whole line: '2028 graduate'. */
const SHORT_BATCH = /^\W{0,4}20[2-3]\d graduate( only)?\W{0,3}$/i
const NOT_A_BATCH =
  /\b(since|founded|established|batch (of (interns|hires)|processing|jobs?)|not (eligible|open)|not be considered|graduation (rate|ceremony))\b/i

function yearsIn(line: string): number[] {
  const full = [...line.matchAll(/\b(20[2-3]\d)\b(?:\s?[-/]\s?(\d\d)\b(?![-/]\d))?/g)].flatMap(
    ([, year, short]) => (short ? [Number(year), 2000 + Number(short)] : [Number(year)]),
  )
  const short = [...line.matchAll(/['’](2[4-9]|3\d)\b/g)].map(match => 2000 + Number(match[1]))
  return [...full, ...short]
}

const OR_LATER =
  /(20\d\d|['’]\d\d)\s*(\+|or later|or after|or beyond|and (later|after|beyond|above)|onwards?)|\b(no earlier than|on or after|after)\b[^.]{0,25}?20\d\d/i
const OR_EARLIER =
  /20\d\d\s*(or (earlier|before|prior)|and (earlier|before))|\b(no later than|on or before|before|by)\b[^.\d]{0,25}?20\d\d/i

const SENTENCE_END = /(?<=[a-z0-9)]\.)\s+(?=[A-Z])/

const readBatch: Rule<Range> = line => {
  if (NOT_A_BATCH.test(line)) return undefined
  // The year and the word must stand in one sentence.
  const said = line
    .split(SENTENCE_END)
    .filter(part => GRADUATION.test(part) || SHORT_BATCH.test(part))
  const years = said.flatMap(yearsIn)
  if (years.length === 0) return undefined
  const from = Math.min(...years)
  const to = Math.max(...years)
  if (from === to && OR_LATER.test(line)) return [from, 2099]
  if (from === to && OR_EARLIER.test(line)) return [2000, to]
  return [from, to]
}

// The year of a bachelor's degree.

const ORDINALS: [RegExp, number][] = [
  [/\b(1st|first|freshm[ae]n)\b/i, 1],
  [/\b(2nd|second|sophomores?|ii)\b/i, 2],
  [/\b(3rd|third|juniors?|penultimate|pre-?final|iii)\b/i, 3],
  [/\b(4th|fourth|seniors?|iv)\b|(?<!pre[- ]?)\bfinal\b|\blast year\b/i, 4],
  [/\b(5th|fifth)\b/i, 5],
]
const ORDINAL =
  '(1st|2nd|3rd|4th|5th|first|second|third|fourth|fifth|final|penultimate|pre[- ]?final|ii|iii|iv)'
const YEAR = '(years?|yrs?)'
const YEARS = String.raw`\b(${ORDINAL}([- ]${YEAR})?\s*(,|/|&|and\b|or\b|-|to\b)\s*(the |your )?){0,5}${ORDINAL}[- ]${YEAR}\b`
const STUDY = String.raw`(students?\b|undergrad\w*|b\.?\s?tech|b\.?e\b|b\.?\s?sc\b|bca\b|mca\b|bachelor|(cse?|ece|computer science)\b|engineering|of (your |a |an |the )?(bachelor|b\.?\s?tech|b\.?e\b|degree|undergrad|stud|college|university|engineering|course))`
const CLASS = `(freshm[ae]n|sophomores?|juniors?|seniors?)`

const YEAR_OF_STUDY = [
  String.raw`${YEARS}(\s*(\([^)]*\)|and above|or above|onwards))?\s*${STUDY}`,
  String.raw`\b(students?|undergraduates?) (who are )?(in|entering|of|from) (their |the )?${YEARS}`,
  String.raw`\b(be|are|you're|you’re) (in|entering) (your|their|the) ${YEARS}`,
  // The degree or a label stands before the years: 'BTech 3rd year', 'Eligibility: final year'.
  String.raw`\b(b\.?\s?tech|b\.?e\b|b\.?\s?sc|bca)\b[ /,:()–—-]{0,5}([\w&]{1,12}[ /,:()–—-]{1,3}){0,2}?${YEARS}`,
  String.raw`\b(eligibility( criteria)?|who can apply|allowed students|year of study)\s*[:?–—-]\s*(only |open to )?${YEARS}`,
  // A short line of years and 'only'.
  String.raw`^\W{0,4}((only (for )?)${YEARS}\W{0,3}$|(for )?${YEARS} only\W{0,3}$)`,
  String.raw`\b(students?|people|those) (who are )?in (their|the) last year\b(?! (at|with|of (operation|business)))`,
  String.raw`${YEARS} or (a )?(master|ph)[\w'’.]{0,8}( degree)? (students?|candidates?)\b`,
  String.raw`\brising ${CLASS}`,
  String.raw`\b${CLASS}(\s*(,|/|&|and\b|or\b)\s*(or |and )?${CLASS})+\b`,
  String.raw`\b${CLASS}[- ](level )?(standing|undergrad\w*|students?\b|year\b)`,
  String.raw`\b(college|university) ${CLASS}`,
].map(source => new RegExp(source, 'i'))

const COMPLETED =
  /\bcompleted (at least |a minimum of )?(?:your |the )?(one|two|three|1|2|3|first|second|third|1st|2nd|3rd) (full )?years? of (your |a |an |the )?(relevant )?(bachelor|undergrad|degree|college|university|stud|b\.?\s?tech|engineering)/i
const COUNT: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  first: 1,
  second: 2,
  third: 3,
  '1st': 1,
  '2nd': 2,
  '3rd': 3,
}
const SEMESTER = /\b([3-7])(?:rd|th) semester (?:or|and) (above|onwards|later|higher)\b/i
const FINAL_SEMESTER =
  /\b(pursuing|studying)\b[^.]{0,60}\bfinal[- ]sem(ester)?\b|\b(in|students? of) (the |your |their )?final[- ]sem(ester)?\b/i
/** 'Penultimate years are ideal, but all years may apply' limits nothing. */
const ALL_YEARS =
  /\b(all|any) years?\b[^.]{0,30}\b(welcome|apply|eligible|considered)\b|\ball years of study\b/i
const AND_ABOVE = /\b(and above|or above|onwards|or higher|or later|up to (a |the )?(master|ph))/i
const AND_BELOW = /\b(years?|yrs?)( students?)? (and|or) (below|under|lower)\b/i
// Only these words say which years: 'apply in the first week' does not.
const NAMED_YEARS = new RegExp(String.raw`${YEARS}|\b${CLASS}\b|\blast year\b`, 'gi')

const readYear: Rule<Range> = line => {
  const said = plain(line)
  // A line about a higher degree only. 'Final year or Master's' takes a bachelor too.
  if (
    /\b(ph\.?\s?d|master)/i.test(said) &&
    !/bachelor|undergrad|b\.?\s?tech|\bfinal[- ]year (students? )?or (a )?(master|ph)/i.test(said)
  ) {
    return undefined
  }
  if (ALL_YEARS.test(said)) return undefined
  const done = said.match(COMPLETED)?.[2]?.toLowerCase()
  if (done) return [(COUNT[done] ?? Number(done)) + 1, 5]
  const semester = said.match(SEMESTER)?.[1]
  if (semester) return [Math.ceil(Number(semester) / 2), 5]
  if (FINAL_SEMESTER.test(said)) return [4, 4]
  if (!YEAR_OF_STUDY.some(rule => rule.test(said))) return undefined
  const words = said.match(NAMED_YEARS)?.join(' ') ?? ''
  const named = ORDINALS.filter(([word]) => word.test(words)).map(([, year]) => year)
  if (named.length === 0) return undefined
  const from = AND_BELOW.test(said) ? 1 : Math.min(...named)
  return [from, AND_ABOVE.test(said) ? 5 : Math.max(...named)]
}

// A degree above a bachelor's.

// Case matters: 'be' and 'ms' are words, 'BE' and 'MS' are degrees.
const BACHELOR_SHORT = /\b(B\.?E|B\.?S|B\.?A|BSc)\b(?!')/
const BACHELOR = /\b(bachelor\w*|b\.?\s?tech|b\.?\s?sc|bca|undergrad\w*|associate['’]?s|diploma)\b/i
const MASTER_SHORT = /\bM\.?S\b(?!\.? (Office|Excel|Word|SQL|Access|Azure|Teams))/
const MASTER = /\bmaster['’]s\b|\bmasters\b|\bmaster of\b|\bm\.?\s?tech\b|\bm\.?\s?sc\b/i
const PHD = /\bph\.?\s?d\b|\bdoctora(l|te)\b/i
const ASKED_FOR =
  /\b(pursuing|pursuit of|studying( for)?|enrolled in|working towards?|completing|seeking|looking for|open to|must (be|have)|require[sd]?)\s+(?:(?!(?:to|with|by|our|from)\b)[\w'’,/()-]+\s+){0,4}?\(?(ph\.?\s?d|doctora|master|m\.?s\b|m\.?\s?sc|m\.?\s?tech)|^(a |an )?(current )?(ph\.?\s?d|doctoral|master['’]?s) (student|candidate)|\b(ph\.?\s?d|master['’]?s)( degree)? (is )?required|\b(ph\.?\s?d|doctoral|master['’]?s|m\.?\s?tech|m\.?\s?sc)\b[^.]{0,20}\b(students|candidates) only\b|\b(internship|position|role|program(me)?|opportunity) is (open )?(only )?(for|to) ([\w-]+ ){0,2}?(ph\.?\s?d|doctoral|master['’]?s)\b|\b(mba|postgraduate|graduate) students only\b/i

// 'You hold a Bachelor's and pursue an MS': the bachelor is done, so it offers nothing.
const HAS_BACHELOR =
  /\b(hold(s|ing)?|has|have|completed|completing|earned|obtained|after)\s+(completed )?(a |an |your |their )?(bachelor['’]?s?|b\.?\s?tech|BS|BE|undergraduate)( degree)?(?![\w'’]*\s*(or\b|\/|,))/i
const PURSUES_HIGHER =
  /\b(pursuing|enrolled in|studying( for)?)\b(?:(?!bachelor|undergrad|b\.?\s?tech)[^.]){0,40}?\b(ph\.?\s?d|doctora|master|m\.?s\b|m\.?\s?tech)/i
// In a title, 'MS' is a degree only in such a place: 'MS Dynamics' is a product.
const TITLE_MS =
  /[(/|]\s*M\.?S\b|\bM\.?S\s*[)/]|\bM\.?S\.?\s*(,|or\b|and\b|&)\s*P[hH]|\bM\.?S\.? ([Ss]tudent|[Ii]ntern|[Cc]andidate)/

const GRADUATE_ONLY = /\b(mba|postgraduate|graduate) students only\b/i

const hasBachelor = (line: string) => BACHELOR.test(line) || BACHELOR_SHORT.test(line)
const bachelorIsDone = (line: string) => HAS_BACHELOR.test(line) && PURSUES_HIGHER.test(line)

const readDegree: Rule<Exclude<Degree, 'bachelor'>> = (line, title) => {
  if ((hasBachelor(line) && !bachelorIsDone(line)) || /\bor equivalent\b/i.test(line)) {
    return undefined
  }
  const asked = (title && /\bintern/i.test(line)) || ASKED_FOR.test(line)
  if (!asked) return undefined
  const short = title ? TITLE_MS.test(line) : MASTER_SHORT.test(line)
  if (MASTER.test(line) || short || GRADUATE_ONLY.test(line)) return 'master'
  return PHD.test(line) ? 'phd' : undefined
}

/** A line that takes a student of a bachelor's degree beats a line about a higher one. */
const offersBachelor: Rule<true> = line =>
  hasBachelor(line) && !bachelorIsDone(line) && STUDENT_NOW.some(rule => rule.test(line))
    ? true
    : undefined

// Years of work.

const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const NUM = String.raw`(?:\d{1,2}|${NUMBERS.join('|')})`
const N = `(${NUM})`
const toNumber = (text: string) => Number(text) || NUMBERS.indexOf(text.toLowerCase()) + 1

// Each rule keeps the lower number in the group 'n'.
const EXPERIENCE = [
  String.raw`\b(?<n>${NUM})(?:\s*\(\d+\))?\s*\+?\s*(?:(?:-|–|—|to)\s*${NUM}\s*)?\+?\s*(?:years?|yrs?)\b[^.]{0,60}?(?<!\b(this|the) )\b(experience|exp)\b`,
  String.raw`\bexperience( required)?\s*(?:[:\-–]|of)\s*(?:minimum |min\.? |at least )?(?<n>${NUM})\s*\+?\s*(?:(?:-|–|—|to)\s*${NUM}\s*)?(?:years?|yrs?)\b`,
  String.raw`\b(?<n>${NUM})\+\s*(?:years?|yrs?) (of|in|with)\b`,
  String.raw`\b(requires?|required|minimum( of)?|at least)\s+(?<n>${NUM})\s*\+?\s*(?:years?|yrs?)\b`,
  String.raw`\b(?<n>${NUM})\s*\+?\s*(?:years?|yrs?) (of|in|as)\b[^.]{0,60}?\b(is|are) (a must|required|mandatory|necessary|essential)\b`,
].map(source => new RegExp(source, 'i'))
const NOT_ASKED =
  /\b(up to|less than|under|maximum|max\.?|no more than|not more than|we (have|bring|are)|our (team|founders?|company|leaders|firm)|brings?|building on|with (over|more than)|history|combined|collective\w*|founded|for (over|more than)|gain|you will|you['’]ll|coursework|academic|personal projects?|university|college|school|degree|bachelor\w*|stud(y|ies)|b\.?\s?tech|months?)\b/i
// 'Acme has 9 years' is about the company. 'You have 2+ years' asks the Student.
const THEIR_YEARS =
  /(?<!\b(you|who|should|must|will|to|and) )\b(has|have|we['’]ve) (over |more than |nearly |about )?\d{1,2}\+? years/i

const readExperience: Rule<number> = line => {
  if (NOT_ASKED.test(line) || THEIR_YEARS.test(line)) return undefined
  const found = EXPERIENCE.map(rule => line.match(rule)?.groups?.n).find(Boolean)
  const years = toNumber(found ?? '')
  // More than ten years is the age of a company, not a thing that an internship asks.
  return years >= 1 && years <= 10 ? years : undefined
}

// Only some colleges.

const NAMED =
  /\b(students?|candidates?|graduates?|degree|pursuing|studying|enrolled|b\.?\s?tech)\b[^.]{0,120}\b(from|at|of)\b[^.]{0,120}\b(tier[- ]?(1|one|2|two|I)\b|(premier|leading|reputed|top) (engineering )?(institut\w+|colleges?|universit\w+))/i
// Case matters: 'bits' is also a word. Each gap has a bound, so that a long line cannot stall.
const FAMOUS =
  /\b([Ss]tudents?|[Cc]andidates?|[Gg]raduates?|[Dd]egree|[Pp]ursuing|[Ss]tudying|B\.?\s?[Tt]ech)\b[^.]{0,120}\b(from|at|of)\b[^.]{0,120}\b(IITs?|NITs?|IIITs?|BITS)\b/
const TIER =
  /\btier[- ]?(1|one|2|two)\b[^.]{0,30}\b(colleges?|institut\w+|universit\w+)\b[^.]{0,20}\bonly\b/i
// Case matters: only a proper name limits the college.
const ONE_SCHOOL =
  /\b([Ss]tudents?|[Cc]andidates?)( (of|at|from))( the)?( [A-Z][\w.&'’-]+)+ (University|Institute|College)\b|\b([Ss]tudents?|[Cc]andidates?) (of|at|from) (the )?(University|Institute) of [A-Z]/

/** 'IIT Delhi - Software Intern'. Case matters. */
const INSTITUTE = /\b(IITs?|NITs?|IIITs?|BITS)\b/

const readCollege: Rule<true> = (line, title) => {
  if (/\b(founder|our team|alumni|backed|built by)\b/i.test(line)) return undefined
  if (title && INSTITUTE.test(line)) return true
  // Without the dots, so that 'B.E.' does not end the sentence.
  const said = plain(line)
  return [NAMED, FAMOUS, TIER, ONE_SCHOOL].some(rule => rule.test(said)) ? true : undefined
}

// The work permit.

const UNSURE =
  /\b(not (for )?(every|all)|case[- ]by[- ]case|may|might|some (roles|positions|cases)|certain (roles|cases)|depending|not guaranteed|cannot guarantee|where possible|on a limited)\b/i
const NONE_NEEDED = /\bno (visa|work permit)s?( is)? (required|needed|necessary)\b/i
// In order: a refusal to sponsor says more than a line about who may work.
const MUST_HAVE = [
  /(\b(no|not|unable|cannot)\b|n['’]t\b)[^.]{0,70}?\b(sponsor\w*|visas?|work permits?)\b|\b(visas?|sponsorship)\b[^.]{0,30}[:–-]\s*(no|none|not)\b|\bwithout (the )?(need (for|of) |requiring )?([\w-]+ ){0,3}?sponsorship\b/i,
  /\b(sponsorship|visa support)\b[^.]{0,50}?\b(not (be )?(available|offered|provided|possible)|unavailable)\b/i,
  /\b(requir\w+|need\w*)\b[^.]{0,30}\bsponsorship\b[^.]{0,40}\bnot (be )?(considered|eligible|accepted)\b/i,
  /\b(existing|valid|current|full) work(ing)? rights?\b|\beligibility to work\b[^.]{0,120}\brequired\b/i,
  /\bmust (have|hold|possess)\b[^.]{0,40}\b(citizenship|residence permit|permanent residency)\b|\b(citizens|permanent residents)( and [\w ]+)? only\b/i,
  /\b(authori[sz]ed|eligible|entitled|permitted) to work\b(?![^.]{0,30}\b(hours|from home|remotely|flexibl\w+)\b)/i,
  /\b(authori[sz]ation|permission) to work in\b[^.]{0,120}\b(required|is needed|mandatory)\b|\bmust (have|hold|possess)\b[^.]{0,50}\b(work (permit|visa|authori[sz]ation)|right to work|authori[sz]ation to work)/i,
  /\b(legal|have|has|hold|possess)\b[^.]{0,30}?\bright to work in\b|\b(work|employment) authori[sz]ation\b[^.]{0,30}\b(is )?(required|needed|mandatory)\b/i,
  /\bcitizen(s|ship)\b[^.]{0,60}\b(required|only)\b|\bmust be\b[^.]{0,30}\b(citizens?\b|u\.?\s?s\.? persons?\b)/i,
  /\bwork (permit|visa|authori[sz]ation)\b[^.]{0,30}\b(required|needed|mandatory)\b/i,
  /\b(only|exclusively) (open )?(for|to) ([A-Z]\w+ ){1,2}(citizens|nationals|residents)\b/i,
  /\blegally authori[sz]ed to (do|complete|take part in) an? (internship|placement)\b|\bqualify as an? u\.?\s?s\.? person\b/i,
]
/** An export rule that also takes those who can get an approval asks for no permit. */
const OPEN_WAY = /\beligible to obtain\b[^.]{0,60}\bauthori[sz]ations?\b/i
/** 'We use E-Verify' tells how the employer checks a hire. It is no refusal to sponsor. */
const checkOnly = (line: string) => /\bE-?Verify\b/i.test(line) && !/\bmust\b/i.test(line)
/** A promise to treat all alike names visas, but it asks for nothing. */
const ALL_ALIKE = /\bdiscriminat\w+|\bequal (opportunity|employment)\b|\bwithout regard\b/i
/** International students on CPT or OPT are welcome: that is not a demand. */
const welcomes = (line: string) =>
  /\b(welcome\w*|including)\b/i.test(line) && /\b(CPT|OPT|international students)\b/.test(line)
const VISA = `(visas?|work permits?|work authori[sz]ation|immigration)`
const HELPS = [
  String.raw`\b(we|company)\b( (do|can|will|also|are able to|are happy to|are glad to|are pleased to|happily|gladly))* (sponsor|arrange|provide|offer|assist with|support|cover)s?\b[^.]{0,60}?\b${VISA}\b`,
  String.raw`\b(we|company)\b[^.]{0,80}?\b(and|can|will) sponsor (your |a )?(work )?visas?(['’]s)?\b`,
  String.raw`\bwe(['’]re| are) (happy|glad|able|open|pleased) to sponsor (international|foreign|overseas) (candidates|students|applicants|interns)\b`,
  String.raw`\b(visa )?sponsorship is (available|offered|provided) for this (position|role|internship)\b`,
  String.raw`\bwork with (successful )?(candidates|applicants|you) to (support|help with|assist with|obtain|arrange) (the |your |their )?visas?\b`,
  String.raw`\b${VISA}( and \w+)? (sponsorship|support|assistance)\b[^.]{0,80}?\b(available|offered|provided|included)\b`,
  String.raw`\b(requir\w+|need\w*) (a )?(visa )?sponsorship\b[^.]{0,30}?\b(welcome|encouraged)\b`,
  String.raw`\bsponsorship is (available|offered|provided)\b[^.]{0,40}?\b${VISA}\b|^(visa|immigration) sponsorship( is)? (available|offered|provided)\b`,
  // A line of a list of benefits, such as 'Visa support and relocation'. Alone, the words
  // are a heading and state nothing.
  String.raw`^(visa|immigration) (sponsorship|support|assistance)(\s*(and|&|,|\+)[\w ,-]{1,40}|\s*[:–-]\s*(yes|available|provided))[.!]?$`,
].map(source => new RegExp(source, 'i'))

/** 'U.S.' becomes 'US', so that its dots do not end a sentence for the rules. */
const plain = (line: string) => line.replace(/\b([A-Z])\./g, '$1')

/** One rule for a refusal or a demand. 'May' in another sentence does not weaken it. */
const needs = (demand: RegExp): Rule<'needed'> => {
  return line => {
    if (NONE_NEEDED.test(line) || ALL_ALIKE.test(line) || welcomes(line)) return undefined
    if (OPEN_WAY.test(line) || checkOnly(line)) return undefined
    const parts = plain(line).split(/;|\. /)
    return parts.some(part => !UNSURE.test(part) && demand.test(part)) ? 'needed' : undefined
  }
}

// A wrong 'helped' can make a wrong 'You can take it', so a line with a 'no' in it never helps.
const NEGATION = /\b(no|not|cannot|unable|without)\b|n['’]t\b/i
// Visa is also the name of a card.
const CARD = /\b(payments?|mastercard|cards?|transactions?)\b/i
// 'Where applicable' promises nothing.
const CONDITIONAL = /\b(where|if|when|as) (applicable|appropriate|eligible)\b|\bfor eligible\b/i
const readHelped: Rule<'helped'> = line => {
  if (UNSURE.test(line) || NEGATION.test(line) || CARD.test(line)) return undefined
  if (CONDITIONAL.test(line)) return undefined
  return HELPS.some(rule => rule.test(plain(line))) ? 'helped' : undefined
}

// Hours in a week.

const HOURS =
  /\b(\d{1,2})\s*(?:(?:-|–|—|to)\s*(\d{1,2})\s*)?\+?\s*(?:hours?|hrs?\.?|h)\s*(?:(?:per|a|each|every|\/)\s*(?:week|wk)\b|weekly\b)|\b(\d{2})[- ]hours?[- ](?:work[- ]?)?week\b|\bweekly hours\s*[:–-]\s*(\d{1,2})\b/i
const OTHERS_TIME =
  /\b(employees|staff|pto|volunteer\w*|training|time off|overtime|accru\w*|maximum of \d+ hours of)\b/i

const readHoursCount: Rule<Range> = line => {
  const match = OTHERS_TIME.test(line) ? null : line.match(HOURS)
  if (!match) return undefined
  const from = Number(match[1] ?? match[3] ?? match[4])
  const to = Number(match[2] ?? from)
  // 'Part-time, up to 40 hours' says two things.
  if (to >= 35 && /\bpart[- ]time\b/i.test(line)) return undefined
  return from >= 5 && to <= 60 && from <= to ? [from, to] : undefined
}

// 'Full-time' after the internship is about a job, not about these hours.
const LATER_JOB =
  /\b(full[- ]time (offer|employment|employees?|hires?|conversion|job|opportunit\w+|roles? (after|upon))|(convert\w*|conversion|transition\w*|offer\w*|return)\b[^.]{0,30}full[- ]time|full[- ]time\b[^.]{0,30}\b(after|upon|following))\b/gi
const timeOf = (kind: 'full' | 'part') =>
  [
    String.raw`\b${kind}[- ]time\b[,\s]+(?:(?!(?:after|upon|following|post|once|engineers?|staff|team\w*|employees?|mentors?|colleagues?|developers?|hires?|with|and)\b)[\w-]+[,\s]+){0,3}?(internships?|intern|co-?op)\b`,
    String.raw`\b(internship|intern|co-?op)\b\s*[(,|:–-]?\s*(is )?(a )?${kind}[- ]time\b`,
    String.raw`^((job|employment|position|work|internship) ?type|type|commitment|schedule|employment|availability)\s*[:–-]?\s*${kind}[- ]time\b`,
    String.raw`\b\d{1,2} (months?|weeks?)\s*[(,]\s*${kind}[- ]time\b|^${kind}[- ]time\s*[,|(–-]\s*\d`,
    String.raw`\b(work(ing)?|available|availability|commit\w*)( to)?( work(ing)?)?( a)? ${kind}[- ]time\b`,
    String.raw`\b(this|the) (is a )?${kind}[- ]time\b|^${kind}[- ]time$`,
    String.raw`\b(internships? (are|is)|(role|position) is) (based )?${kind}[- ]time\b`,
    // A header in parts: 'Acme | Pune | Full-time'.
    String.raw`\|\s*${kind}[- ]time\s*(\||$)`,
  ].map(source => new RegExp(source, 'i'))
const FULL = timeOf('full')
const PART = timeOf('part')

const EITHER = String.raw`(full([- ]time)? (or|\/) part[- ]time|part[- ]time (or|\/) full[- ]time)\b`
const FULL_OR_PART = new RegExp(
  String.raw`^(hours|commitment|((job|employment|position|internship) ?)?type|schedule|availability)\s*[:–-]\s*${EITHER}|\b(internships?|positions?|roles?) (is|are|can be) (either )?${EITHER}|\b${EITHER} internships?\b`,
  'i',
)

const readHoursWords: Rule<Range> = line => {
  if (OTHERS_TIME.test(line)) return undefined
  if (FULL_OR_PART.test(line)) return [10, 40]
  const now = line.replace(LATER_JOB, '')
  if (FULL.some(rule => rule.test(now))) return [40, 40]
  return PART.some(rule => rule.test(line)) ? [10, 30] : undefined
}

// Length and start.

const MONTH_NAMES = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
// Case matters: 'may' and 'march' are also words.
const MONTH = String.raw`(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\b\.?`
const DAY = String.raw`(?:\s+(\d{1,2})(?:st|nd|rd|th)?\b)?`
// The day stands before or after the month: '24th May', 'May 24'.
const DAY_FIRST = String.raw`(?:\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of )?)?`
const DATE = String.raw`${DAY_FIRST}${MONTH}${DAY}(?:,?\s*(20\d\d))?`
const DATE_RANGE = new RegExp(
  String.raw`${DATE}\s*(?:-|–|—|to|through|until|till|and (?:ending|concluding) in)\s*(?:(?:[Mm]on|[Tt]ues|[Ww]ednes|[Tt]hurs|[Ff]ri)day,?\s*)?(?:[Ee]arly |[Mm]id[- ]|[Ll]ate )?${DATE}`,
)
const NOT_THE_WORK =
  /\b(apply|applying|applications? (deadline|window|period|clos\w+|open\w*|are)|deadline|interviews?|graduat\w*|register|registration|class of|degree)\b/i

interface Span {
  first: number
  firstDay: number | undefined
  last: number
  lastDay: number | undefined
  year: string | undefined
}

const monthNumber = (name: string) => MONTH_NAMES.indexOf(name.slice(0, 3)) + 1

const NUMBER_RANGE =
  /\b(\d{1,2})\/(\d{1,2})\/(?:20)?(\d\d)\s*(?:-|–|—|to)\s*(\d{1,2})\/(\d{1,2})\/(?:20)?(\d\d)\b/

/** '6/7/27-8/16/27'. Only when a number above 12 shows which one is the day. */
function numbersIn(line: string): Span | undefined {
  const match = line.match(NUMBER_RANGE)
  if (!match) return undefined
  const [a, b, year, c, d] = match.slice(1).map(Number) as [number, number, number, number, number]
  const american = b > 12 || d > 12
  if (!american && a <= 12 && c <= 12) return undefined
  const [first, firstDay, last, lastDay] = american ? [a, b, c, d] : [b, a, d, c]
  if (first > 12 || last > 12) return undefined
  return { first, firstDay, last, lastDay, year: `20${String(year).padStart(2, '0')}` }
}

/** The dates of the work, such as 'June 1 to August 31, 2027'. */
function spanIn(line: string): Span | undefined {
  if (NOT_THE_WORK.test(line)) return undefined
  const match = line.match(DATE_RANGE)
  if (!match?.[2] || !match[6]) return numbersIn(line)
  const [, early, first = '', late, startYear, lastEarly, last, lastLate, endYear] = match
  const firstDay = early ?? late
  const lastDay = lastEarly ?? lastLate
  const wraps = monthNumber(last as string) < monthNumber(first)
  const year = startYear ?? (endYear && String(Number(endYear) - (wraps ? 1 : 0)))
  return {
    first: monthNumber(first),
    firstDay: firstDay ? Number(firstDay) : undefined,
    last: monthNumber(last as string),
    lastDay: lastDay ? Number(lastDay) : undefined,
    year,
  }
}

const LENGTH_CONTEXT =
  /\b(weeks? (we|you)(['’]ll| will)|intern\w*|duration|program\w*|commit\w*|engagement|placement|co-?op|contract|length|period|summer|available|availability|term|minimum|tenure|starting|assignment|consecutive)\b|\bover \d[^.]{0,20}you(['’]ll| will)\b/i
// A line with '[' or 'e.g.' is often a template that nobody filled in.
const OTHER_LENGTH =
  /\b(probation\w*|notice|every|within|past|last|ago|leave|vesting|parental|graduat\w*|after (\d|the first)|first \d+|months?( of)?( [\w-]+){0,3} experience|months? (or (more|longer) )?of( [\w-]+){0,5} experience)\b|\[|\be\.g\./i
const COUNTED = String.raw`\b${N}(?:\s*\+|\s+or (?:more|longer))?\s*(?:(?:-|–|—|to|or|/)\s*${N}\s*\+?)?[- ]?`
const WEEKS = new RegExp(`${COUNTED}(?:consecutive |full )?weeks?\\b`, 'i')
const MONTHS = new RegExp(`${COUNTED}(?:consecutive |full )?months?\\b`, 'i')

const readLength: Rule<Range> = line => {
  if (!LENGTH_CONTEXT.test(line) || OTHER_LENGTH.test(line)) return undefined
  const weeks = line.match(WEEKS)
  const match = weeks ?? line.match(MONTHS)
  if (!match?.[1]) return undefined
  const inMonths = (text: string) => {
    const n = toNumber(text)
    return weeks ? Math.max(1, Math.round((n * 12) / 52)) : n
  }
  const from = inMonths(match[1])
  const to = match[2] ? inMonths(match[2]) : from
  return from >= 1 && to <= 24 && from <= to ? [from, to] : undefined
}

/** Dates count in the title, in a line about the internship, and in a line that starts with them. */
const STARTS_WITH_DATE = new RegExp(`^${DAY_FIRST}${MONTH}`)
const datesOfWork = (line: string, title: boolean) =>
  title || STARTS_WITH_DATE.test(line) || LENGTH_CONTEXT.test(line) ? spanIn(line) : undefined

const readSpanLength: Rule<Range> = (line, title) => {
  const span = datesOfWork(line, title)
  if (!span) return undefined
  const { first, firstDay, last, lastDay } = span
  const apart = (last - first + 12) % 12
  const length = firstDay && lastDay ? Math.round(apart + (lastDay - firstDay) / 30) : apart + 1
  return length >= 1 ? [length, length] : undefined
}

const month = (year: string, n: number) => `${year}-${String(n).padStart(2, '0')}`

const START_DATE = new RegExp(
  String.raw`\b(?:[Jj]oining|[Ss]tart(?:s|ing)?|[Bb]egin(?:s|ning)?|[Cc]ommenc\w+)\b[^.]{0,50}?\b${MONTH}${DAY},?\s*(20\d\d)`,
)
/** 'Start: 01.02.27'. With dots the day stands first. */
const DOTTED_START = /^\W{0,4}start( date)?\s*[:–-]\s*\d{1,2}\.(\d{1,2})\.(?:20)?(\d\d)\b/i
/** 'The Winter 2027 term, starting in January': the one year of the line. */
const START_MONTH = new RegExp(String.raw`\b[Ss]tarting (?:in|from) ${MONTH}`)

const readStartDate: Rule<string> = line => {
  if (NOT_THE_WORK.test(line)) return undefined
  const match = line.match(START_DATE)
  if (match?.[1] && match[3]) return month(match[3], monthNumber(match[1]))
  const dotted = line.match(DOTTED_START)
  if (dotted && Number(dotted[2]) >= 1 && Number(dotted[2]) <= 12) {
    return month(`20${dotted[3]}`, Number(dotted[2]))
  }
  const named = line.match(START_MONTH)?.[1]
  const years = new Set(line.match(/\b20\d\d\b/g))
  const [year] = years
  return named && year && years.size === 1 ? month(year, monthNumber(named)) : undefined
}

const readSpanStart: Rule<string> = (line, title) => {
  const span = datesOfWork(line, title)
  return span?.year ? month(span.year, span.first) : undefined
}

const SEASON_MONTH: Record<string, number> = { spring: 1, summer: 5, fall: 9, autumn: 9 }
const SEASON =
  /\b(spring|summer|fall|autumn)\b(?:[\s,'’(–—-]+(?:intern\w*|co-?op|program(?:me)?|analyst|of))*[\s,'’(–—-]+(20\d\d)\b|\b(20\d\d)\s+(spring|summer|fall|autumn)\b/i
/** 'Spring & Summer 2027' names two starts, so none is sure. */
const TWO_SEASONS =
  /\b(spring|summer|fall|autumn|winter)\s*(&|and\b|or\b|\/)\s*(spring|summer|fall|autumn|winter)\b/i
const readSeason: Rule<string> = (line, title) => {
  if (!(title || LENGTH_CONTEXT.test(line)) || NOT_THE_WORK.test(line)) return undefined
  if (TWO_SEASONS.test(line)) return undefined
  const match = line.match(SEASON)
  const season = (match?.[1] ?? match?.[4])?.toLowerCase()
  const year = match?.[2] ?? match?.[3]
  return season && year ? month(year, SEASON_MONTH[season] as number) : undefined
}

// Pay.

const MONEY = String.raw`(?:[$£€₹]|\b(?:INR|USD|EUR|GBP|CAD|CHF|PLN|Rs\.?))\s?\d`
const PAY_WORD = String.raw`\b(stipend|salary|compensation|remuneration|wage|pay)\b`
const PAID = [
  String.raw`\bpaid(,? [\w-]+){0,2}? (internship|intern\b|co-?op|position|role|opportunity|placement|program)`,
  String.raw`${PAY_WORD}( (type|range|rate))?\s*[:–-]\s*(up to )?(${MONEY}|\d|competitive|paid|hourly|monthly)`,
  String.raw`\b(competitive|attractive|monthly)( [\w-]+){0,2}? (stipend|salary|compensation|pay|wage)\b`,
  String.raw`\bpay(s)? (you )?competitively\b`,
  String.raw`\b(top|above)[- ](of[- ])?(the[- ])?market( [\w-]+){0,2}? (pay|salary|stipend|compensation)\b`,
  String.raw`^\W{0,4}stipend\b[^:]{0,40}:\s*(?!(no\b|none|nil\b|n\/?a\b|unpaid|not\b|zero\b|0\b|equity|certificat))\S`,
  String.raw`^\W{0,4}hourly (compensation|pay|wage|rate)\W{0,3}$`,
  String.raw`\b(hourly|monthly|annual|weekly)( base)? (range|rate)\b[^.]{0,80}?${MONEY}`,
  String.raw`(${PAY_WORD}|\bpay rate\b)[^.]{0,80}?${MONEY}`,
  String.raw`${MONEY}[\d,.]*k?[^.]{0,40}?${PAY_WORD}`,
  String.raw`${MONEY}[\d,.]*k?\s*(USD )?(gross |net )?(per |/ ?|an? )(hour|hr|month|week|year|annum)`,
  String.raw`\b(CHF|USD|EUR|GBP|INR)\s?\d[\d,.]*k? (monthly|weekly|hourly)\b|\d[\d,.]*k? ?(USD|EUR|INR|GBP|CHF) (per|an?) (hour|month|week|year)\b`,
  String.raw`[$£€₹]\s?\d[\d,.]*k?\s*[—–-]\s*[$£€₹]?\s?\d[\d,.]*k?\s*(USD|CAD|GBP|EUR)\b`,
].map(source => new RegExp(source, 'i'))
const UNPAID =
  /\bunpaid\b(?![- ](leave|time))|\bno (stipend|salary)\b|\b(is|are) not paid\b|\bthis is a volunteer (internship|position|role)\b/i
const VOLUNTEER_TITLE = /\(volunteer\)|\bvolunteer intern(ship)?\b|\bintern(ship)? \(?volunteer\b/i
const OTHER_PAY =
  /\bpaid (time|holidays?|leave|vacation|sick|search|media|social|ads?|advertising|marketing|acquisition|channels?)\b|\bsalary expectations?\b|\b(expected|current) (salary|stipend)\b|\bfull[- ]time (positions?|employees?|roles?|hires?)\b|\bpaid [\w ]{0,20}(after|upon)\b/i

const readUnpaid: Rule<'unpaid'> = (line, title) =>
  UNPAID.test(line) || (title && VOLUNTEER_TITLE.test(line)) ? 'unpaid' : undefined
const readPaid: Rule<'paid'> = line =>
  !OTHER_PAY.test(line) && !UNPAID.test(line) && PAID.some(rule => rule.test(line))
    ? 'paid'
    : undefined

const QUESTION = /\?\W*$|^(are|do|will|would|have|can) you\b/i

/** No person writes a longer line. Some rules are slow on one of 100,000 characters. */
const LONGEST_LINE = 2000

/** Read the Facts of a Posting with fixed rules. Every Fact keeps the exact line. */
export function readFacts(lines: string[], place?: Fact<Place>): Facts {
  const short = lines.filter(line => line.length <= LONGEST_LINE)
  // A question, as in a form, states nothing.
  const said = mark(short).filter(({ text }) => !QUESTION.test(text))
  const asked = said.filter(({ soft }) => !soft)
  const found: { [K in keyof Facts]: Facts[K] | undefined } = {
    place,
    students: readStudents(said),
    batch: find(asked, readBatch),
    year: find(asked, readYear),
    degree: find(said, offersBachelor) ? undefined : find(asked, readDegree),
    experience: find(asked, readExperience),
    college: find(asked, readCollege),
    // A posting that says both is read as the strict one.
    permit:
      find<'needed' | 'helped'>(said, ...MUST_HAVE.map(needs)) ??
      find<'needed' | 'helped'>(said, readHelped),
    hours: find(said, readHoursCount, readHoursWords),
    months: find(said, readLength, readSpanLength),
    starts: find(said, readStartDate, readSpanStart, readSeason),
    pay: find<'paid' | 'unpaid'>(said, readUnpaid) ?? find<'paid' | 'unpaid'>(said, readPaid),
  }
  return Object.fromEntries(Object.entries(found).filter(([, fact]) => fact)) as Facts
}
