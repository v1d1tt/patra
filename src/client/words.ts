import type { Facts, Place, Range } from '../lib/opening.ts'

const near = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

/** 'yesterday', '3 hours ago' */
export function ago(time: string): string {
  const minutes = (Date.parse(time) - Date.now()) / 60_000
  if (minutes > -60) return near.format(Math.round(minutes), 'minute')
  if (minutes > -60 * 24) return near.format(Math.round(minutes / 60), 'hour')
  return near.format(Math.round(minutes / 60 / 24), 'day')
}

export const clock = (time: string) =>
  new Date(time).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })

/** '12 March' */
export const dayName = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })

/** 'Remote, open to India' */
export function placeName({ mode, countries, cities }: Place): string {
  if (mode === 'remote') {
    if (countries.length === 0) return 'Remote, open to the world'
    const few = countries.length > 3 ? `${countries.length} countries` : countries.join(', ')
    return `Remote, open to ${few}`
  }
  const where = [...cities, ...countries].join(', ')
  return mode === 'hybrid' ? `${where}, hybrid` : where
}

const range = ([from, to]: Range, unit: string) =>
  from === to ? `${from} ${unit}` : `${from} to ${to} ${unit}`

/** What an Opening says about time and money, in a few words. */
export function shortFacts({ place, pay, hours, months }: Facts): string {
  return [
    place && placeName(place.value),
    pay && (pay.value === 'paid' ? 'paid' : 'unpaid'),
    months && range(months.value, months.value[1] === 1 ? 'month' : 'months'),
    hours && range(hours.value, 'hours a week'),
  ]
    .filter(Boolean)
    .join(', ')
}
