import type { Degree, Work } from './opening.ts'

/** What the Student tells the tool. It stays in the browser. */
export interface Profile {
  degree: Degree
  /** The year in which the Student finishes the degree. */
  graduates: number | null
  /** The country where the Student lives and may work without a permit. */
  home: string
  /** Hours in a week that are free during the term. 0 means none. */
  termHours: number
  /** The months without classes, for example 2027-05 to 2027-07. */
  breakFrom: string
  breakTo: string
  /** Where the Student can work in the break. */
  breakPlace: 'remote' | 'home' | 'anywhere'
  work: Work[]
  name: string
  /** Links that prove the work: GitHub, a live project, a post. */
  proofs: Proof[]
  /** What the Student wants an Assistant to know, in own words. */
  about: string
}

/** One thing that the Student made, with a link that anyone can open. */
export interface Proof {
  what: string
  url: string
}

/** The next long break of a college in India: May to July. */
function nextBreak(today: Date) {
  const year = today.getMonth() > 5 ? today.getFullYear() + 1 : today.getFullYear()
  return { breakFrom: `${year}-05`, breakTo: `${year}-07` }
}

export function emptyProfile(today = new Date()): Profile {
  return {
    degree: 'bachelor',
    graduates: null,
    home: 'India',
    termHours: 20,
    ...nextBreak(today),
    breakPlace: 'anywhere',
    work: ['ai', 'software', 'data', 'security'],
    name: '',
    proofs: [],
    about: '',
  }
}

/** The number of months in the break, first and last month included. */
export function breakMonths({ breakFrom, breakTo }: Profile): number {
  const month = (text: string) => Number(text.slice(0, 4)) * 12 + Number(text.slice(5, 7))
  return Math.max(0, month(breakTo) - month(breakFrom) + 1)
}
