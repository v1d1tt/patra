/*
  The location words of a Source, as a Place. One rule matters most: when a country is not
  certain, there is no Place, and the Verdict says to ask. The tables hold what the Sources
  write. A name that is missing gives no Place, never a wrong one.
*/
import type { Fact, Place } from './opening.ts'

/** Country code, then each way a Source writes the country. The first one is the name we show. */
const COUNTRIES = `
AE United Arab Emirates|UAE
AL Albania
AM Armenia
AR Argentina
AT Austria
AU Australia
AZ Azerbaijan
BD Bangladesh
BE Belgium
BG Bulgaria
BH Bahrain
BO Bolivia
BR Brazil|Brasil
BY Belarus
CA Canada
CH Switzerland
CL Chile
CN China
CO Colombia
CR Costa Rica
CY Cyprus
CZ Czechia|Czech Republic
DE Germany|Deutschland
DK Denmark
DO Dominican Republic
DZ Algeria
EC Ecuador
EE Estonia
EG Egypt
ES Spain|España
FI Finland
FR France
GB United Kingdom|UK|U.K.|England|Scotland|Wales|Great Britain
GE Georgia (country)
GH Ghana
GR Greece
GT Guatemala
HR Croatia
HU Hungary
ID Indonesia
IE Ireland
IL Israel
IN India
IS Iceland
IT Italy|Italia
JO Jordan
JP Japan
KE Kenya
KH Cambodia
KR South Korea|Korea|Republic of Korea
KW Kuwait
KZ Kazakhstan
LK Sri Lanka
LT Lithuania
LU Luxembourg
LV Latvia
MA Morocco
MD Moldova
MK North Macedonia
MM Myanmar
MT Malta
MU Mauritius
MX Mexico|México
MY Malaysia
NG Nigeria
NL Netherlands|The Netherlands|Holland
NO Norway
NP Nepal
NZ New Zealand
OM Oman
PA Panama
PE Peru|Perú
PH Philippines
PK Pakistan
PL Poland|Polska
PR Puerto Rico
PT Portugal
PY Paraguay
QA Qatar
RO Romania
RS Serbia
RU Russia
SA Saudi Arabia|KSA
SE Sweden
SI Slovenia
SK Slovakia
SV El Salvador
TH Thailand
TN Tunisia
TR Türkiye|Turkey
TW Taiwan
UA Ukraine
US United States|USA|U.S.|U.S.A.|United States of America|America
UY Uruguay
UZ Uzbekistan
VE Venezuela
VN Vietnam|Viet Nam
ZA South Africa
`

/** Country code, then cities, states and provinces that a Source names without the country. */
const CITIES = `
AE Dubai|Abu Dhabi
AL Tirana
AM Yerevan
AR Buenos Aires
AT Vienna|Wien|Graz|Linz|Salzburg
AU Sydney|Melbourne|Brisbane|Perth|Adelaide|Canberra|New South Wales|Victoria|Queensland
AZ Baku
BD Dhaka
BE Brussels|Antwerp|Ghent|Leuven
BG Sofia
BR São Paulo|Sao Paulo|Rio de Janeiro|Belo Horizonte|Curitiba|Florianopolis|Florianópolis|Porto Alegre|Recife|Santa Catarina|Campinas
BY Minsk
CA Toronto|Vancouver|Montreal|Montréal|Ottawa|Waterloo|Kitchener|Calgary|Edmonton|Quebec|Québec|Quebec City|Winnipeg|Halifax|Mississauga|Markham|Kanata|Ontario|British Columbia|Alberta|BC|ON|QC|AB
CH Zurich|Zürich|Geneva|Genève|Lausanne|Basel|Bern|Lugano|Zug
CL Santiago
CN Beijing|Shanghai|Shenzhen|Guangzhou|Hangzhou|Suzhou|Chengdu|Nanjing|Xiamen|Wuhan|Xi'an
CO Bogota|Bogotá|Medellin|Medellín
CZ Prague|Praha|Brno
DE Berlin|Munich|München|Hamburg|Frankfurt|Frankfurt am Main|Cologne|Köln|Stuttgart|Düsseldorf|Dusseldorf|Karlsruhe|Dresden|Leipzig|Bonn|Nuremberg|Nürnberg|Augsburg|Aachen|Darmstadt|Heidelberg|Hannover|Bremen|Dortmund|Essen|Freiburg|Garching|Ottobrunn|Taufkirchen|Bavaria|Bayern
DK Copenhagen|Aarhus|Odense
EE Tallinn|Tartu
EG Cairo
ES Madrid|Barcelona|Valencia|Malaga|Málaga|Seville|Bilbao
FI Helsinki|Espoo|Tampere|Oulu
FR Paris|Lyon|Toulouse|Bordeaux|Montpellier|Nantes|Lille|Grenoble|Marseille|Nice|Rennes|Sophia Antipolis|Boulogne-Billancourt
GB London|Cambridge|Oxford|Bristol|Manchester|Edinburgh|Glasgow|Birmingham|Leeds|Belfast|Cardiff|Reading|Southampton|Nottingham|Sheffield|Newcastle|Coventry|Harwell|Stevenage
GR Athens|Thessaloniki
HK Hong Kong
HR Zagreb
HU Budapest
ID Jakarta|Bandung|Bali
IE Dublin|Cork|Galway|Limerick
IL Tel Aviv|Tel Aviv-Yafo|Haifa|Jerusalem|Herzliya|Petah Tikva
IN Bengaluru|Bangalore|Mumbai|Navi Mumbai|Delhi|New Delhi|Delhi NCR|NCR|Gurgaon|Gurugram|Noida|Greater Noida|Faridabad|Ghaziabad|Hyderabad|Secunderabad|Pune|Chennai|Kolkata|Ahmedabad|Gandhinagar|Vadodara|Surat|Sanand|Jaipur|Indore|Bhopal|Nagpur|Nashik|Lucknow|Kanpur|Chandigarh|Mohali|Ludhiana|Dehradun|Kochi|Trivandrum|Thiruvananthapuram|Coimbatore|Madurai|Mysuru|Mysore|Mangaluru|Mangalore|Visakhapatnam|Vizag|Bhubaneswar|Patna|Ranchi|Guwahati|Karnataka|Maharashtra|Tamil Nadu|Telangana|Haryana|Uttar Pradesh|Gujarat|West Bengal|Kerala|Rajasthan|Andhra Pradesh|Madhya Pradesh|Punjab|Odisha
IT Milan|Milano|Rome|Roma|Turin|Torino|Bologna|Florence|Pisa|Naples
JP Tokyo|Osaka|Kyoto|Yokohama|Fukuoka
KE Nairobi
KR Seoul|Pangyo|Seongnam|Daejeon|Busan
KZ Almaty|Astana
LT Vilnius|Kaunas
LU Luxembourg City
LV Riga
MA Casablanca|Rabat
MK Skopje
MX Mexico City|Ciudad de México|Guadalajara|Monterrey
MY Kuala Lumpur|Penang|Selangor|Petaling Jaya
NG Lagos|Abuja
NL Amsterdam|Rotterdam|Eindhoven|Utrecht|Delft|The Hague|Leiden|Groningen|Nijmegen
NO Oslo|Trondheim|Bergen
NZ Auckland|Wellington
PE Lima
PH Manila|Makati|Taguig|Cebu
PK Karachi|Lahore|Islamabad
PL Warsaw|Warszawa|Krakow|Kraków|Cracow|Wroclaw|Wrocław|Gdansk|Gdańsk|Poznan|Poznań|Lodz|Łódź|Katowice
PT Lisbon|Lisboa|Porto|Braga
RO Bucharest|Cluj|Cluj-Napoca|Iasi|Timisoara
RS Belgrade|Novi Sad
RU Moscow
SA Riyadh|Jeddah
SE Stockholm|Gothenburg|Göteborg|Malmö|Malmo|Lund|Uppsala|Linköping
SG Singapore
SI Ljubljana
SK Bratislava
TH Bangkok
TN Tunis
TR Istanbul|İstanbul|Ankara|Izmir
TW Taipei|Hsinchu|Taichung
UA Kyiv|Kiev|Lviv
US New York City|NYC|San Francisco|San Francisco Bay Area|SF Bay Area|Bay Area|Silicon Valley|South San Francisco|San Jose|San Mateo|San Diego|San Carlos|Los Angeles|Palo Alto|Menlo Park|Mountain View|Sunnyvale|Santa Clara|Cupertino|Redwood City|Redwood Shores|Fremont|Pleasanton|Hayward|Oakland|Berkeley|Foster City|Irvine|Costa Mesa|Santa Monica|El Segundo|Long Beach|Torrance|Hawthorne|Sacramento|Seattle|Bellevue|Redmond|Kirkland|Portland|Boston|Somerville|Cambridge MA|Waltham|Chicago|Austin|Dallas|Houston|San Antonio|Plano|Denver|Boulder|Colorado Springs|Atlanta|Alpharetta|Miami|Orlando|Tampa|St Petersburg|Jacksonville|Washington D.C.|Washington DC|D.C.|DC|Arlington|McLean|Reston|Herndon|Pittsburgh|Philadelphia|Detroit|Ann Arbor|Grand Rapids|Minneapolis|St. Louis|Kansas City|Salt Lake City|Phoenix|Tempe|Scottsdale|Las Vegas|Raleigh|Durham|Charlotte|Nashville|Columbus|Cincinnati|Cleveland|Indianapolis|Madison|Baltimore|Stamford|Jersey City|Princeton|Huntsville|Albuquerque|Honolulu|Buffalo|New Haven
UY Montevideo
UZ Tashkent
VN Ho Chi Minh City|Ho Chi Minh|HCMC|Hanoi|Ha Noi|Da Nang
ZA Cape Town|Johannesburg
`

const STATES =
  `Alabama AL|Alaska AK|Arizona AZ|Arkansas AR|California CA|Colorado CO|Connecticut CT|Delaware DE|Florida FL|Georgia GA|Hawaii HI|Idaho ID|Illinois IL|Indiana IN|Iowa IA|Kansas KS|Kentucky KY|Louisiana LA|Maine ME|Maryland MD|Massachusetts MA|Michigan MI|Minnesota MN|Mississippi MS|Missouri MO|Montana MT|Nebraska NE|Nevada NV|New Hampshire NH|New Jersey NJ|New Mexico NM|New York NY|North Carolina NC|North Dakota ND|Ohio OH|Oklahoma OK|Oregon OR|Pennsylvania PA|Rhode Island RI|South Carolina SC|South Dakota SD|Tennessee TN|Texas TX|Utah UT|Vermont VT|Virginia VA|Washington WA|West Virginia WV|Wisconsin WI|Wyoming WY|District of Columbia DC`.split(
    '|',
  )

/** Parts of the world that do not hold India. 'Asia' and 'APAC' are not certain, so not here. */
const REGIONS: Record<string, string> = {
  emea: 'EMEA',
  europe: 'Europe',
  eu: 'Europe',
  'european union': 'Europe',
  americas: 'the Americas',
  'north america': 'North America',
  latam: 'Latin America',
  'latin america': 'Latin America',
  'south america': 'Latin America',
}

const key = (words: string) => words.toLowerCase()

function table(rows: string) {
  const found = new Map<string, string>()
  for (const row of rows.trim().split('\n')) {
    const code = row.slice(0, 2)
    for (const name of row.slice(3).split('|')) found.set(key(name), code)
  }
  return found
}

const countryCode = table(COUNTRIES)
const cityCode = table(CITIES)
const countryName = new Map(
  COUNTRIES.trim()
    .split('\n')
    .map(row => [row.slice(0, 2), row.slice(3).split('|')[0] ?? '']),
)
countryName.set('HK', 'Hong Kong').set('SG', 'Singapore')
const stateNames = new Set(STATES.map(state => key(state.slice(0, -3))))
const stateCodes = new Set(STATES.map(state => state.slice(-2)))

const MODE = /^(?:fully |100% )?(remote|hybrid|on[- ]?site|in[- ]office)(?: first| only)?$/i
const WORLD = /^(?:worldwide|anywhere(?: in the world)?|work from anywhere)$/i

/** Words around a name that say nothing about the country. */
const bare = (token: string) =>
  token
    .replace(/^(?:anywhere in(?: the)?|within(?: the)?|greater) /i, '')
    .replace(/ (?:hq|headquarters|office|area|based|metro|region|sar|only|remote)$/i, '')
    .trim()

interface Part {
  countries: string[]
  cities: string[]
  mode?: 'remote' | 'hybrid'
  world: boolean
}

/** One place, such as 'Bengaluru, Karnataka, India' or 'Remote (US)'. */
function readPart(words: string): Part {
  const tokens = words
    // 'FI Tampere', 'US.CO.Denver' and 'Durham NC': a code stands next to the name.
    .replace(/^([A-Z]{2}) (?=[A-Z][a-z])/, '$1,')
    .replace(/\b(US|USA)\.([A-Z]{2})\./, '$1,$2,')
    .replace(/([a-z]) ([A-Z]{2})(?=$|,)/g, '$1,$2')
    .split(/\s*(?:[,()[\]:/]|\s[-–—]\s|[–—]|(?<=\b[A-Z]{2})-|-(?=remote\b|hybrid\b))\s*/i)
    .map(token => token.trim())
    .filter(Boolean)
  const part: Part = { countries: [], cities: [], world: false }
  let global = false
  const names: string[] = []
  for (const token of tokens) {
    const mode = token.match(MODE)?.[1]?.toLowerCase()
    if (mode === 'remote' || mode === 'hybrid') part.mode = mode
    else if (WORLD.test(token)) part.world = true
    else if (/^global(ly)?$/i.test(token)) global = true
    else if (!mode) names.push(bare(token))
  }
  if (global && part.mode === 'remote') part.world = true

  // 'Cambridge, MA' and 'London, Ontario': the words after a city say which country.
  const qualifies = (name: string | undefined) =>
    name !== undefined &&
    (stateCodes.has(name) ||
      stateNames.has(key(name)) ||
      countryCode.has(key(name)) ||
      /^(ontario|quebec|british columbia|alberta|bc|on|qc|ab)$/i.test(name))
  const saysUs = names.some(name => countryCode.get(key(name)) === 'US')
  const add = (code: string) => {
    const name = countryName.get(code)
    if (name) part.countries.push(name)
  }
  for (const [at, name] of names.entries()) {
    const lower = key(name)
    // 'CA United States' is one token: the country is at its end.
    const last = [...countryCode].find(([country]) => lower.endsWith(` ${country}`))
    if (/^[A-Z]{2}$/.test(name) && name !== 'UK') {
      const city = cityCode.get(key(names[at - 1] ?? names[at + 1] ?? ''))
      if (city === name) add(name)
      else if (saysUs && stateCodes.has(name)) add('US')
      else if (countryCode.has(lower)) add(countryCode.get(lower) as string)
      // 'IN' alone is India or Indiana, so it says nothing.
      else if (at > 0 && name !== 'IN' && stateCodes.has(name)) add('US')
      else if (cityCode.get(lower)) add(cityCode.get(lower) as string)
      else if (at === 0 && countryName.has(name) && name !== 'IN') add(name)
    } else if (countryCode.has(lower)) add(countryCode.get(lower) as string)
    else if (REGIONS[lower]) part.countries.push(REGIONS[lower])
    else if (cityCode.has(lower)) {
      part.cities.push(name)
      // A state of the USA has the same name as a city.
      if (!qualifies(names[at + 1])) add(cityCode.get(lower) as string)
    } else if (stateNames.has(lower)) add('US')
    else if (last) add(last[1])
  }
  return part
}

const PARTS = /\s*(?:[;|•\n]|\s\/\s|\s&\s|\sor\s)\s*/i

/** A country code such as 'IN', or the name of a country. */
function namedCountry(words: string): string | undefined {
  const code = countryName.has(words) ? words : countryCode.get(key(words))
  return code && countryName.get(code)
}

/**
 * The Place that the location words of a Source state. `country` is a country field of the
 * Source, and `mode` a field that says how the work is done. The line keeps the words.
 */
export function placeFrom(
  words: (string | null | undefined)[],
  { mode, country }: { mode?: Place['mode']; country?: string | null } = {},
): Fact<Place> | undefined {
  const given = [...new Set(words.map(text => text?.trim()).filter(text => text !== undefined))]
    .filter(Boolean)
    .slice(0, 20)
  const parts = given
    .flatMap(text => text.split(PARTS))
    .filter(Boolean)
    .map(readPart)
  const field = country ? namedCountry(country.trim()) : undefined
  let line = given.join('; ')
  // The country field speaks for the first place when its words do not.
  const first = parts[0]
  if (field && (!first || (first.countries.length === 0 && !first.world))) {
    if (first) first.countries.push(field)
    else parts.push({ countries: [field], cities: [], world: false })
    if (!given.includes(String(country))) line = line ? `${line}, ${country}` : String(country)
  }
  if (parts.length === 0) return undefined

  const countries = [...new Set(parts.flatMap(part => part.countries))]
  // 'Anywhere' next to a named country is not certain.
  const world = countries.length === 0 && parts.some(part => part.world)
  const known = parts.every(part => part.countries.length > 0 || (world && part.world))
  // With India in the list, one more unknown office changes nothing for the Student.
  if (!world && !known && !countries.includes('India')) return undefined
  const how =
    mode ??
    (world || parts.every(part => part.mode === 'remote')
      ? 'remote'
      : parts.some(part => part.mode)
        ? 'hybrid'
        : 'on site')
  // 'Worldwide' on an office job is not a place that we understand.
  if (world && how !== 'remote') return undefined
  return {
    value: {
      mode: how,
      countries,
      cities: [...new Set(parts.flatMap(part => part.cities))],
    },
    line,
  }
}

/** 'Location: Pune', also after an emoji or a list mark. */
const LABEL = /^[^\p{L}\p{N}]*(?:(?:job|work|office) )?location\s*[:–—-]\s*(.*)$/iu

// Chat posts in India say 'remote' in their own words. Only a whole line of them counts.
const HOME = '(work(ing)?[- ]from[- ]home|wfh)'
const MODE_NAME =
  '((work )?mode( of (work|internship))?|working model|(job|work|internship) ?type|location|type)'
const AT_HOME = [
  // 'Work from home', 'Location: Remote (WFH)', 'Job Type - WFH only'.
  String.raw`^[^\p{L}\p{N}]*(${MODE_NAME}\s*[:–—-]\s*)?(remote\s*[/|(–—-]\s*)?${HOME}\)?( (internship|opportunity|only|available))?(\s*[(,/]\s*(remote|${HOME})\s*\)?){0,2}[^\p{L}\p{N}]*$`,
  // 'Mode: Remote', 'Work mode: online'. 'Location: Remote' does not say which country.
  String.raw`^[^\p{L}\p{N}]*((work )?mode( of (work|internship))?|work type)\s*[:–—-]\s*(fully )?(remote|online|virtual)( only)?[^\p{L}\p{N}]*$`,
].map(source => new RegExp(source, 'iu'))
/** In the first line, as in 'Python Intern (WFH)', unless the words turn it around. */
const HOME_TITLE = new RegExp(
  String.raw`[(\[|,–—-]\s*${HOME}\s*[)\]]?\s*$|^${HOME} (internship|opportunity)\b`,
  'i',
)
const TURNED = /\b(no|not|option\w*|hybrid|office|on[- ]?site)\b/i
/** Location words that fit work from home without a country. */
const ANY_PLACE = /^(remote|online|virtual|wfh|work(ing)? from home|pan[- ]?india|anywhere)\b/i

/** The line that says that the work is done at home. */
function homeLine(lines: string[]): string | undefined {
  const [title = ''] = lines
  if (title.length <= 100 && HOME_TITLE.test(title) && !TURNED.test(title)) return title
  return lines.find(line => line.length <= 60 && AT_HOME.some(rule => rule.test(line)))
}

/**
 * The Place in the text of a Posting that has no field for it. Only a line that is about the
 * location or about work from home counts: a city in another line can be the office of the
 * company, not of the work.
 */
export function placeInText(lines: string[]): Fact<Place> | undefined {
  const home = homeLine(lines)
  for (const [at, line] of lines.entries()) {
    const named = line.match(LABEL)
    const heading = /^(?:job |work )?location:?$/i.test(line)
    if (!named && !heading) continue
    const words = named?.[1] || lines[at + 1]
    const place = placeFrom([words])
    if (place) {
      if (home && place.value.mode === 'on site') {
        return { value: { ...place.value, mode: 'remote' }, line: home }
      }
      return { value: place.value, line: named?.[1] ? line : (words as string) }
    }
    // A place that we do not know can be in another country.
    if (home && words && !ANY_PLACE.test(words)) return undefined
  }
  return home ? { value: { mode: 'remote', countries: [], cities: [] }, line: home } : undefined
}
