import { changeProfile, vault } from './vault.ts'

const YEARS = Array.from({ length: 6 }, (_, n) => new Date().getFullYear() + n)
const HOURS = [0, 10, 15, 20, 25, 30, 40]

/** The next 18 months, for example 2027-05. */
const MONTHS = Array.from({ length: 18 }, (_, n) => {
  const first = new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth() + n, 1))
  const name = first.toLocaleString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return [first.toISOString().slice(0, 7), name] as const
})

interface PickProps {
  id?: string
  label: string
  value: string
  from: readonly (readonly [value: string, name: string])[]
  onPick: (value: string) => void
}

/** A choice inside a sentence. */
export function Pick({ id, label, value, from, onPick }: PickProps) {
  return (
    <select
      id={id}
      class={value ? 'pick' : 'pick empty'}
      aria-label={label}
      value={value}
      onChange={event => onPick(event.currentTarget.value)}
    >
      {from.map(([option, name]) => (
        <option key={option} value={option}>
          {name}
        </option>
      ))}
    </select>
  )
}

/** The Profile as one sentence. Each underlined word is a choice. */
export function ProfileLine() {
  const { graduates, termHours, breakFrom, breakTo, breakPlace, home } = vault.value.profile
  const months = (now: string) =>
    MONTHS.some(([id]) => id === now) ? MONTHS : ([[now, now], ...MONTHS] as const)
  return (
    <p class="say">
      I graduate in{' '}
      <Pick
        label="Year you graduate"
        value={graduates ? String(graduates) : ''}
        from={[
          ...(graduates ? [] : [['', 'which year?'] as const]),
          ...YEARS.map(year => [String(year), String(year)] as const),
        ]}
        onPick={year => changeProfile({ graduates: Number(year) || null })}
      />
      . In the term I can work{' '}
      <Pick
        label="Free hours in a week of the term"
        value={String(termHours)}
        from={HOURS.map(n => [String(n), n ? `${n} hours a week` : 'no hours'] as const)}
        onPick={hours => changeProfile({ termHours: Number(hours) })}
      />
      . From{' '}
      <Pick
        label="First month of your break"
        value={breakFrom}
        from={months(breakFrom)}
        onPick={month => changeProfile({ breakFrom: month })}
      />{' '}
      to{' '}
      <Pick
        label="Last month of your break"
        value={breakTo}
        from={months(breakTo)}
        onPick={month => changeProfile({ breakTo: month })}
      />{' '}
      I can work{' '}
      <Pick
        label="Where you can work in the break"
        value={breakPlace}
        from={[
          ['anywhere', 'anywhere in the world'],
          ['home', `anywhere in ${home}`],
          ['remote', 'remote only'],
        ]}
        onPick={place => changeProfile({ breakPlace: place as typeof breakPlace })}
      />
      .
    </p>
  )
}
