import type { Place } from './opening.ts'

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
