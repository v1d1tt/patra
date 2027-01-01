// What the Student does next for one Application, and on which day.
import type { Application, State } from './vault.ts'

export interface Step {
  on: string
  what: string
  /** Set for a step that the tool proposed. It says what 'Done' means. */
  kind?: 'apply' | 'write' | 'close'
  /** The Student wrote the words. The tool never replaces them. */
  own?: true
}

type Progress = Pick<Application, 'state' | 'followUps' | 'next'>

/** The day of a date where the Student is, for example 2027-01-05. */
export function dayOf(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** The step that the tool proposes for a state. */
export function toolStep(
  state: State,
  followUps: number,
  closesOn: string | null,
  today: string,
): Step | null {
  if (state === 'saved') {
    if (!closesOn) return null
    const early = addDays(closesOn, -2)
    return { on: early > today ? early : today, what: 'Apply', kind: 'apply' }
  }
  if (state !== 'applied') return null
  if (followUps === 0) return { on: addDays(today, 6), what: 'Write again', kind: 'write' }
  const on = addDays(today, 7)
  if (followUps === 1) return { on, what: 'Write once more', kind: 'write' }
  return { on, what: "No answer? Set it to 'Closed'", kind: 'close' }
}

/** The Student chose another state. Own words stay. */
export function afterState(application: Application, state: State, today: string): Progress {
  const { next, followUps, closesOn } = application
  if (state === application.state) return { state, followUps, next }
  return {
    state,
    followUps: 0,
    next: next?.own
      ? { on: next.on, what: next.what, own: true }
      : toolStep(state, 0, closesOn, today),
  }
}

/** The Student did the step. Only a step in the words of the tool changes the state. */
export function afterDone(application: Application, today: string): Progress {
  const { next, closesOn } = application
  let { state, followUps } = application
  if (next?.kind === 'write') followUps += 1
  else if (next?.kind === 'apply' && !next.own) {
    state = 'applied'
    followUps = 0
  } else if (next?.kind === 'close' && !next.own) state = 'closed'
  return { state, followUps, next: toolStep(state, followUps, closesOn, today) }
}

/** The Student changed the words or the day of a step. Empty words remove it. */
export function edited(step: Step | null, on: string, what: string): Step | null {
  const words = what.trim()
  if (!words) return null
  const own = !step || step.own || words !== step.what
  return { on, what: words, ...(step?.kind && { kind: step.kind }), ...(own && { own: true }) }
}

export type Due = Application & { next: Step }

/** The steps that are late or due in the next 7 days, in date order. */
export function dueSteps(applications: Application[], today: string): Due[] {
  const until = addDays(today, 7)
  return applications
    .filter((one): one is Due => one.state !== 'closed' && !!one.next && one.next.on <= until)
    .sort((a, b) => a.next.on.localeCompare(b.next.on) || a.id.localeCompare(b.id))
}
