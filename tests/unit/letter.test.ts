import { describe, expect, test } from 'vitest'
import { slidesOf } from '../../src/lib/deck.ts'
import { draftPack } from '../../src/lib/draft-pack.ts'
import type { Hook } from '../../src/lib/hook.ts'
import { marked, swapped } from '../../src/lib/letter.ts'
import { check } from '../../src/lib/letter-check.ts'
import { emptyProfile } from '../../src/lib/profile.ts'
import { freeTime, starter } from '../../src/lib/starter.ts'
import type { Letter } from '../../src/lib/vault.ts'

const hook: Hook = {
  kind: 'bug',
  fact: "a search for 'rate limit' in the Quillbase docs shows the 2024 page first",
  url: 'https://example.dev/qb',
  on: '2027-01-02',
}
const profile = {
  ...emptyProfile(new Date('2027-01-02')),
  name: 'Asha Rao',
  graduates: 2028,
  proofs: [{ what: 'a docs search that ranks by release date', url: 'https://example.dev/search' }],
}
const good: Letter = {
  id: '1',
  kind: 'email',
  company: 'Quillbase',
  site: null,
  opening: null,
  to: 'Maya Lind',
  hook,
  subject: 'Old page first in Quillbase search',
  text: `Hi Maya,

A search for 'rate limit' in the Quillbase docs shows the 2024 page first. The steps are at https://example.dev/qb

I would rank a docs page by its release date, so the 2024 page drops below the new one. I did this in a docs search of my own, and the right page came first in most of my test questions: https://example.dev/search

I am free 20 hours a week now, and full time from May 2027 to July 2027. Would you take an intern for this?

Asha Rao`,
  sentOn: null,
  changedAt: 0,
}
const musts = (part: Partial<Letter>, others: Letter[] = []) =>
  check({ ...good, ...part }, profile, others)
    .filter(({ weight }) => weight === 'must')
    .map(({ text }) => text)
const tips = (part: Partial<Letter>) =>
  check({ ...good, ...part }, profile)
    .filter(({ weight }) => weight === 'tip')
    .map(({ text }) => text)
const change = (from: string, to: string) => ({ text: good.text.replace(from, to) })
const FIRST = "A search for 'rate limit' in the Quillbase docs shows the 2024 page first."

test('a letter that only fits one company has nothing to fix', () => {
  expect(check(good, profile)).toEqual([])
})

describe('what must change before the letter goes out', () => {
  test.each<[string, Partial<Letter>, RegExp]>([
    ['a gap', change('Hi Maya,', 'Hi [first name],'), /Fill the gap \[first name\]/],
    ['a gap in the subject', { subject: '[subject]' }, /Fill the gap \[subject\]/],
    ['a greeting to nobody', change('Hi Maya,', 'Dear Hiring Manager,'), /one person by name/],
    ['a start about me', change(FIRST, `I am a student in Pune. ${FIRST}`), /Start with them/],
    [
      'a start for anyone',
      change(FIRST, `Your product looks great. ${FIRST}`),
      /Start with your Hook/,
    ],
    ['no company name', { text: good.text.replaceAll('Quillbase', 'your') }, /Name Quillbase/],
    [
      'a mass mail phrase',
      change('The steps', 'I hope you are doing well. The steps'),
      /Cut 'I hope you are doing well'/,
    ],
    [
      'no question',
      change('Would you take an intern for this?', 'I want to be an intern.'),
      /Ask one question/,
    ],
    [
      'no proof',
      {
        hook: { ...hook, kind: 'launch' },
        text: good.text.replace(': https://example.dev/search', '.'),
      },
      /something that you made/,
    ],
    ['an empty subject', { subject: '' }, /Write a subject/],
    ['a subject for anyone', { subject: 'Internship application' }, /Change the subject/],
    ['a long note', { kind: 'note' }, /LinkedIn allows 200 characters/],
  ])('%s', (_, part, expected) => {
    expect(musts(part)).toEqual([expect.stringMatching(expected)])
  })

  test('the same letter to a second company', () => {
    const other = {
      ...good,
      id: '2',
      company: 'Inkwell',
      text: good.text.replace('Quillbase', 'Inkwell'),
    }
    expect(musts({}, [other])).toEqual([
      expect.stringMatching(/nearly the same as your letter to Inkwell/),
    ])
    // An email and a note to one company may share text, until one of them is sent.
    expect(musts({}, [{ ...other, company: 'Quillbase' }])).toEqual([])
    expect(musts({}, [{ ...other, company: 'Quillbase', sentOn: '2027-01-02' }])).toEqual([
      expect.stringMatching(/nearly the same as your letter to Quillbase/),
    ])
    expect(
      musts({}, [
        {
          ...other,
          text: 'Hi Jo,\n\nYour import tool drops the last row of a file with 65,536 rows.',
        },
      ]),
    ).toEqual([])
  })
})

describe('what makes the letter better', () => {
  test.each<[string, Partial<Letter>, RegExp]>([
    [
      'a sentence for anyone',
      change('The steps are', 'Great teams move fast. The steps are'),
      /^Sentence 2 could go to any company/,
    ],
    [
      'two questions',
      change('The steps are', 'Is this known? The steps are'),
      /Ask one thing\. You ask 2/,
    ],
    ['no free time', { text: good.text.replace(/I am free.*2027\. /, '') }, /when you are free/],
    ['a number from nowhere', change('most of my', '87% of my'), /Is 87% true\?/],
    ['a number that is only part of a known one', change('most of my', '27 of my'), /Is 27 true\?/],
    ['a long dash', change('now, and', 'now — and'), /long dash/],
    [
      'a long subject',
      { subject: 'The old page comes first in the Quillbase docs search' },
      /Cut the subject/,
    ],
    [
      'an attachment',
      change('The steps are at', 'I attached the steps, also at'),
      /Link to your work/,
    ],
    [
      'a referral',
      change('Would you take an intern for this?', 'Can you give me a referral for this?'),
      /stranger for a referral/,
    ],
  ])('%s', (_, part, expected) => {
    expect(musts(part)).toEqual([])
    expect(tips(part)).toEqual([expect.stringMatching(expected)])
  })
})

test('each sentence says who it is about', () => {
  const text = `Hi Maya,\n\n${FIRST} You have a nice team. I am free 20 hours a week. Shall I fix it?\n\nAsha`
  const marks = marked({ ...good, text }, profile).flat()
  expect(marks.map(({ mark }) => mark)).toEqual([
    'frame',
    'theirs',
    'anyone',
    'yours',
    'ask',
    'frame',
  ])
  // The name alone does not make a sentence true for one company only.
  const [only] = marked({ ...good, text: 'I love Quillbase.' }, profile).flat()
  expect(only?.mark).toBe('anyone')
})

test('a generic letter shows each sentence that could go to anyone', () => {
  const text =
    'Hi Maya,\n\nI love what you build. Your team is great. I learn fast. I work hard. I am a fan.'
  expect(musts({ text })[0]).toMatch(/Start with your Hook/)
  expect(tips({ text })).toContain(
    'Sentences 2, 3, 4 and 5 could go to any company. Cut them, or make them about Quillbase.',
  )
})

test('the title of a slide is not a sentence, but a question in it is', () => {
  const text = `${FIRST}\n\nHow I know\nI read the docs.\n\nWould you take an intern?`
  const marks = marked({ ...good, kind: 'deck', text }, profile).flat()
  expect(marks.map(({ mark }) => mark)).toEqual(['theirs', 'frame', 'anyone', 'ask'])
})

describe('marks that are easy to get wrong', () => {
  const markOf = (sentence: string, part: Partial<Letter> = {}) =>
    marked({ ...good, text: `${FIRST}\n\n${sentence}`, ...part }, profile)
      .flat()
      .at(1)?.mark

  test('a number, a year or a common word alone does not belong to the company', () => {
    const numbers = {
      hook: { ...hook, fact: 'I asked the demo 40 questions in 2027 for a full-time team' },
    }
    expect(markOf('I can work 40 hours a week in 2027.', numbers)).toBe('yours')
    expect(markOf('I want a full-time place.', numbers)).toBe('anyone')
    expect(markOf('Of the 40 questions, most were good.', numbers)).toBe('theirs')
  })

  test('a version or a name with a dash belongs to the company', () => {
    const release = { hook: { ...hook, fact: 'You released quill-js v4.0' } }
    expect(markOf('I read the notes of v4.0 today.', release)).toBe('theirs')
    expect(markOf('I use quill-js at home.', release)).toBe('theirs')
  })

  test('a detail about the company that is not in the Hook gets no mark', () => {
    expect(markOf('The offline mode of Quillbase loses a note when two tabs are open.')).toBe(
      'named',
    )
    expect(markOf('I love Quillbase.')).toBe('anyone')
    expect(markOf('I came across Quillbase and I love what you are building.')).toBe('anyone')
    expect(markOf('I came across Quillbase and its innovative mission and vision.')).toBe('anyone')
  })

  test('a name, a closing word and a link under the text are the frame', () => {
    const text = `${FIRST}\n\nBest,\nAsha Rao\nhttps://example.dev/search`
    const marks = marked({ ...good, text }, profile).flat()
    expect(marks.map(({ mark }) => mark)).toEqual(['theirs', 'frame', 'frame', 'yours'])
  })
})

test('a greeting needs one name', () => {
  const greet = (greeting: string) => musts(change('Hi Maya,', greeting))
  for (const fine of ['Hi Maya,', 'Hello Maya and team,', 'hey maya,', 'Maya,']) {
    expect(greet(fine)).toEqual([])
  }
  for (const nobody of [
    'Hi,',
    'Hi team,',
    'Dear Sir or Madam,',
    'Dear Quillbase Team,',
    'Hello there!',
  ]) {
    expect(greet(nobody)).toEqual([expect.stringMatching(/one person by name/)])
  }
})

test('the swap test puts another name into the same letter', () => {
  expect(swapped('Quillbase is great. I like quillbase.', 'Quillbase', 'Inkwell')).toBe(
    'Inkwell is great. I like Inkwell.',
  )
  expect(swapped('C++ (now)', 'C++', 'Rust')).toBe('Rust (now)')
})

test('a deck is text with an empty line between two slides', () => {
  expect(slidesOf('One\na\nb\n\n\nTwo\n \nThree')).toEqual([
    { title: 'One', lines: ['a', 'b'] },
    { title: 'Two', lines: [] },
    { title: 'Three', lines: [] },
  ])
  const long = `${hook.fact}\n${'word '.repeat(50)}`
  expect(tips({ kind: 'deck', text: long })).toContainEqual(
    expect.stringMatching(/Use 3 to 5 slides/),
  )
  expect(tips({ kind: 'deck', text: long })).toContainEqual(expect.stringMatching(/Cut it to 40/))
})

describe('the first text', () => {
  const start = {
    to: 'Maya Lind',
    company: 'Quillbase',
    hook,
    question: 'Would you take an intern?',
  }

  test.each(['email', 'note', 'message', 'deck'] as const)(
    '%s starts with the Hook and has a gap',
    kind => {
      const { subject, text } = starter({ ...start, kind }, profile)
      expect(text).toContain(hook.fact.slice(1))
      expect(text).toContain('Would you take an intern?')
      const open = check({ ...good, kind, subject, text }, profile).map(finding => finding.text)
      expect(open).toContainEqual(expect.stringMatching(/Fill the gap/))
    },
  )

  test('uses only what the Student gave', () => {
    const nobody = { ...emptyProfile(new Date('2027-01-02')), termHours: 0 }
    const { text } = starter({ ...start, to: '', kind: 'email' }, nobody)
    expect(text).toContain('Hi [first name],')
    expect(text).toContain('[your name]')
    expect(text).toContain('[One thing that you made')
    expect(freeTime(nobody)).toBe('I am free full time from May 2027 to July 2027.')
  })
})

test('the Draft Pack holds the facts, the rules and the shape', () => {
  const pack = draftPack(good, profile, 'Do you take students who graduate in 2028?', {
    id: 'x',
    title: 'Search Intern',
    company: 'Quillbase',
    companyUrl: null,
    url: 'https://example.dev/job',
    source: 'himalayas',
    work: ['ai'],
    postedOn: null,
    closesOn: null,
    facts: { students: { value: true, line: 'You study for a degree now.' } },
  })
  for (const part of [
    hook.fact,
    hook.url,
    'Asha Rao',
    'https://example.dev/search',
    '60 to 110 words',
    "'You study for a degree now.'",
    'Do you take students who graduate in 2028?',
    'Do not invent',
  ]) {
    expect(pack).toContain(part)
  }
})
