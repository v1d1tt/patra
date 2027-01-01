import { expect, test } from 'vitest'
import { readFacts } from '../../src/lib/facts.ts'
import type { Place } from '../../src/lib/opening.ts'
import { withinReach } from '../../src/lib/reach.ts'

const permit = (line: string) => readFacts([line]).permit?.value
const reach = (place: Partial<Place>, line = '') =>
  withinReach(
    readFacts([line], {
      value: { mode: 'on site', countries: [], cities: [], ...place },
      line: '',
    }),
  )

test.each([
  ['We sponsor visas.', 'helped'],
  ['Visa support and a relocation package', 'helped'],
  ['We do not sponsor visas.', 'needed'],
  ["We aren't able to sponsor visas for this role.", 'needed'],
  ['You must be authorized to work in the United States.', 'needed'],
  ['This role is not eligible for visa sponsorship.', 'needed'],
  ['Will you need visa sponsorship?', undefined],
  ['You work with the sponsor of the project.', undefined],
])('%s', (line, value) => expect(permit(line)).toBe(value))

test('the list keeps what a student in India can act on', () => {
  expect(reach({ mode: 'remote' })).toBe(true)
  expect(reach({ mode: 'remote', countries: ['Kenya', 'India'] })).toBe(true)
  expect(reach({ countries: ['India'] })).toBe(true)
  expect(withinReach({})).toBe(true)
})

test('the list leaves out what nobody in India can take', () => {
  expect(reach({ mode: 'remote', countries: ['Germany'] })).toBe(false)
  expect(reach({ mode: 'remote', countries: ['Germany'] }, 'We sponsor visas.')).toBe(false)
  expect(reach({ countries: ['Germany'] })).toBe(false)
  expect(reach({ countries: ['Germany'] }, 'We sponsor visas.')).toBe(true)
})
