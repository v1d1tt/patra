import { expect, test } from 'vitest'
import type { Place } from '../../src/lib/opening.ts'
import { placeFrom } from '../../src/lib/place.ts'

const read = (words: string, more?: Parameters<typeof placeFrom>[1]) =>
  placeFrom([words], more)?.value
const remote = (...countries: string[]): Partial<Place> => ({ mode: 'remote', countries })
const office = (...countries: string[]): Partial<Place> => ({ mode: 'on site', countries })

test('the line does not say the country field twice', () => {
  expect(placeFrom(['IN'], { country: 'IN' })?.line).toBe('IN')
})

test.each<[string, Partial<Place>]>([
  ['Bengaluru, Karnataka, India', { ...office('India'), cities: ['Bengaluru', 'Karnataka'] }],
  ['Remote - EMEA', remote('EMEA')],
  ['San Francisco, CA; New York, NY', office('United States')],
  ['Remote (US)', remote('United States')],
  ['Hybrid, Berlin', { mode: 'hybrid', countries: ['Germany'], cities: ['Berlin'] }],
  ['India - Remote', remote('India')],
  ['Remote, Bangalore', remote('India')],
  ['London, Paris, Hong Kong', office('United Kingdom', 'France', 'Hong Kong')],
  ['London, Ontario', office('Canada')],
  ['Cambridge, MA', office('United States')],
  ['Cambridge, UK', office('United Kingdom')],
  ['Toronto, CA', office('Canada')],
  ['Cupertino, California, USA', office('United States')],
  ['Bangalore, IN', office('India')],
  ['IN - Hyderabad', office('India')],
  ['US-CA-Menlo Park', office('United States')],
  ['PL-Warsaw-Lixa C', office('Poland')],
  ['FI Tampere', office('Finland')],
  ['San Mateo, CA United States', office('United States')],
  ['Bangkok based', office('Thailand')],
  ['Anywhere in the US (Remote)', remote('United States')],
  ['Worldwide', remote()],
  ['Remote - Anywhere in the World', remote()],
  ['Remote, Global', remote()],
  ['Bengaluru or Xyzville', office('India')],
  ['Berlin | Pune', office('Germany', 'India')],
  ['Durham NC', office('United States')],
  ['US.CO.Denver', office('United States')],
  ['Berlin DE', office('Germany')],
  ['Abu Dhabi, UAE; Hong Kong SAR', office('United Arab Emirates', 'Hong Kong')],
  ['Anywhere; India', office('India')],
])('%s', (words, place) => {
  expect(read(words)).toMatchObject(place)
})

// A wrong 'remote for the world' is the worst error. With any doubt there is no Place.
test.each([
  'Remote',
  'Hybrid',
  'Global',
  'Remote - APAC',
  'Asia',
  'Xyzville',
  'Springfield, IN',
  'Berlin or Xyzville',
  'Remote; New York, NY',
  'Remote - Anywhere; US',
  'Online',
  '',
])('no Place for %j', words => {
  expect(read(words)).toBeUndefined()
})

test('the line keeps the words of the source', () => {
  expect(placeFrom(['San Francisco, CA', 'New York, NY', 'San Francisco, CA'])?.line).toBe(
    'San Francisco, CA; New York, NY',
  )
})

test('a country field speaks only when the words do not', () => {
  expect(placeFrom(['Remote'], { country: 'US' })).toMatchObject({
    value: remote('United States'),
    line: 'Remote, US',
  })
  expect(placeFrom(['Xyzville'], { country: 'India' })).toMatchObject({
    value: office('India'),
    line: 'Xyzville, India',
  })
  expect(placeFrom(['Berlin'], { country: 'US' })).toMatchObject({
    value: office('Germany'),
    line: 'Berlin',
  })
  expect(placeFrom([], { country: 'IN', mode: 'remote' })?.value).toMatchObject(remote('India'))
})

test('a mode field of the source wins over the words', () => {
  expect(read('Boston', { mode: 'remote' })).toMatchObject(remote('United States'))
  expect(read('Worldwide', { mode: 'on site' })).toBeUndefined()
})
