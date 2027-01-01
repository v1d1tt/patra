import { expect, test } from 'vitest'
import {
  addDays,
  afterDone,
  afterState,
  dayOf,
  dueSteps,
  edited,
  toolStep,
} from '../../src/lib/next-step.ts'
import type { Application } from '../../src/lib/vault.ts'

const today = '2027-01-10'
const application = (more: Partial<Application> = {}): Application => ({
  id: 'https://example.com/a',
  kind: 'internship',
  title: 'Software Intern',
  company: 'Example Labs',
  url: 'https://example.com/a',
  from: null,
  state: 'saved',
  closesOn: null,
  next: null,
  followUps: 0,
  notes: '',
  changedAt: 1,
  ...more,
})
/** Apply a change of the rules to an Application. */
const done = (one: Application, on = today) => ({ ...one, ...afterDone(one, on) })
const moved = (one: Application, state: Application['state'], on = today) => ({
  ...one,
  ...afterState(one, state, on),
})

test('days move over the end of a month and of a year', () => {
  expect(addDays('2027-01-30', 2)).toBe('2027-02-01')
  expect(addDays('2027-01-01', -2)).toBe('2026-12-30')
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  expect(dayOf(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05')
})

test('to do with a closing date: apply 2 days before it, today when that is past', () => {
  expect(toolStep('saved', 0, '2027-02-01', today)).toEqual({
    on: '2027-01-30',
    what: 'Apply',
    kind: 'apply',
  })
  expect(toolStep('saved', 0, '2027-01-11', today)?.on).toBe(today)
  expect(toolStep('saved', 0, null, today)).toBeNull()
})

test('sent: write again in 6 days, once more 7 days after that, then suggest closed', () => {
  const sent = moved(application({ closesOn: '2027-02-01' }), 'applied')
  expect(sent.next).toEqual({ on: '2027-01-16', what: 'Write again', kind: 'write' })

  const first = done(sent, '2027-01-16')
  expect(first).toMatchObject({ state: 'applied', followUps: 1 })
  expect(first.next).toEqual({ on: '2027-01-23', what: 'Write once more', kind: 'write' })

  const second = done(first, '2027-01-23')
  expect(second).toMatchObject({ state: 'applied', followUps: 2 })
  expect(second.next).toEqual({
    on: '2027-01-30',
    what: "No answer? Set it to 'Closed'",
    kind: 'close',
  })

  expect(done(second, '2027-01-30')).toMatchObject({ state: 'closed', next: null })
})

test('done on the step to apply marks the application as sent', () => {
  const one = application({ next: toolStep('saved', 0, '2027-02-01', today) })
  expect(done(one)).toMatchObject({
    state: 'applied',
    followUps: 0,
    next: { on: '2027-01-16', kind: 'write' },
  })
})

test('a new state starts the follow-ups again, and the same state changes nothing', () => {
  const one = application({ state: 'applied', followUps: 2 })
  expect(moved(one, 'talking')).toMatchObject({ followUps: 0, next: null })
  expect(moved(one, 'applied')).toEqual(one)
})

test('the tool never overwrites own words', () => {
  const step = edited({ on: today, what: 'Apply', kind: 'apply' }, '2027-01-12', ' Ask Asha first ')
  expect(step).toEqual({ on: '2027-01-12', what: 'Ask Asha first', kind: 'apply', own: true })
  for (const state of ['applied', 'talking', 'offer', 'closed'] as const) {
    expect(moved(application({ next: step }), state).next).toEqual({
      on: '2027-01-12',
      what: 'Ask Asha first',
      own: true,
    })
  }
})

test('done on own words never changes the state', () => {
  const apply = application({
    closesOn: '2027-02-01',
    next: { on: today, what: 'Ask Asha', kind: 'apply', own: true },
  })
  expect(done(apply)).toMatchObject({ state: 'saved', next: { what: 'Apply' } })
  const close = application({
    state: 'applied',
    followUps: 2,
    next: { on: today, what: 'Wait', kind: 'close', own: true },
  })
  expect(done(close)).toMatchObject({ state: 'applied', next: { kind: 'close' } })
})

test('a follow-up in own words still counts as a follow-up', () => {
  const one = application({
    state: 'applied',
    next: { on: today, what: 'Email Asha', kind: 'write', own: true },
  })
  expect(done(one)).toMatchObject({ followUps: 1, next: { what: 'Write once more' } })
})

test('a new date alone keeps the words of the tool, so the tool may replace them', () => {
  const step = edited(
    { on: today, what: 'Write again', kind: 'write' },
    '2027-02-01',
    'Write again',
  )
  expect(step).toEqual({ on: '2027-02-01', what: 'Write again', kind: 'write' })
  expect(moved(application({ state: 'applied', next: step }), 'talking').next).toBeNull()
})

test('a step of the Student is own, and empty words remove a step', () => {
  expect(edited(null, today, 'Read the docs')).toEqual({
    on: today,
    what: 'Read the docs',
    own: true,
  })
  expect(edited({ on: today, what: 'Apply', kind: 'apply' }, today, '  ')).toBeNull()
})

test('due: late steps and steps in the next 7 days, in date order, not for closed ones', () => {
  const at = (id: string, on: string, state: Application['state'] = 'saved') =>
    application({ id, state, next: { on, what: 'Apply' } })
  const all = [
    at('soon', '2027-01-17'),
    at('far', '2027-01-18'),
    at('late', '2026-12-01'),
    at('closed', today, 'closed'),
    at('now', today),
    application({ id: 'none' }),
  ]
  expect(dueSteps(all, today).map(one => one.id)).toEqual(['late', 'now', 'soon'])
})
