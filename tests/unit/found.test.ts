import { expect, test } from 'vitest'
import { factsOf, linkIn, pasted } from '../../src/lib/found.ts'
import { placeInText } from '../../src/lib/place.ts'

test('a line about the location gives the Place, with that exact line', () => {
  expect(placeInText(['Software Intern', '📍 Location: Pune, India'])).toEqual({
    value: { mode: 'on site', countries: ['India'], cities: ['Pune'] },
    line: '📍 Location: Pune, India',
  })
  expect(placeInText(['Job location', 'Bengaluru'])?.line).toBe('Bengaluru')
})

test('a city in another line is not the Place', () => {
  expect(placeInText(['Our head office is in Pune.', 'Location: to be decided'])).toBeUndefined()
  expect(placeInText(['Our offices', 'Pune', 'Delhi'])).toBeUndefined()
})

test('a pasted text gives its lines, and the first link that is not a chat', () => {
  const found = pasted(
    'Intern wanted\n\nJoin https://t.me/quill\nApply: https://quillbase.dev/jobs/4.\n',
  )
  expect(found.lines[0]).toBe('Intern wanted')
  expect(found.url).toBe('https://quillbase.dev/jobs/4')
  expect(pasted('No link here').url).toBeNull()
})

test('one word with a dot and a path is a link, a text is not', () => {
  expect(linkIn(' https://jobs.lever.co/quillbase/9f ')).toBe('https://jobs.lever.co/quillbase/9f')
  expect(linkIn('quillbase.dev/careers/4')).toBe('https://quillbase.dev/careers/4')
  expect(linkIn('Apply at https://quillbase.dev')).toBeNull()
  expect(linkIn('B.Tech')).toBeNull()
  expect(linkIn('javascript:alert(1)')).toBeNull()
})

test('the Facts keep the exact lines, and the title counts as a line', () => {
  const facts = factsOf({
    title: '2028 batch Software Intern',
    company: 'Quillbase',
    url: null,
    lines: ['Location: Remote, India', 'This is a paid internship.'],
    closesOn: null,
    hasPage: false,
  })
  expect(facts.batch?.line).toBe('2028 batch Software Intern')
  expect(facts.place?.line).toBe('Location: Remote, India')
  expect(facts.pay?.line).toBe('This is a paid internship.')
})
