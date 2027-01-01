import { expect, test } from 'vitest'
import { emptyProfile } from '../../src/lib/profile.ts'
import {
  agentFound,
  agentRequest,
  dollars,
  fetched,
  forbidsBots,
  MOST_STEPS,
  question,
  searchResults,
} from '../../src/lib/search.ts'

test.each([
  'https://www.linkedin.com/jobs/view/1',
  'https://in.linkedin.com/jobs/1',
  'https://lnkd.in/abc',
  'https://internshala.com/internship/detail/x',
  'https://unstop.com/internships/x',
  'https://www.ycombinator.com/companies/x/jobs',
  'https://in.indeed.com/viewjob?jk=1',
  'https://www.glassdoor.co.in/Job/x.htm',
  'https://LinkedIn.com./jobs/1',
])('Patra does not fetch %s', address => {
  expect(forbidsBots(address)).toBe(true)
})

test.each([
  'https://quillbase.dev/careers',
  'https://linkedin.example.dev/jobs',
  'https://notunstop.com/x',
  'https://example.dev/?from=linkedin.com',
])('Patra may fetch %s', address => {
  expect(forbidsBots(address)).toBe(false)
})

test('the question comes from the words, the kinds of work, the country and the break', () => {
  const profile = {
    ...emptyProfile(),
    work: ['ai' as const, 'data' as const],
    breakFrom: '2027-05',
    breakTo: '2027-07',
  }
  expect(question(profile, ' robotics ')).toBe(
    'robotics AI or data internship India May to July 2027',
  )
  expect(question({ ...profile, work: [] }, '')).toBe('tech internship India May to July 2027')
})

test('search keeps only results with a web link', () => {
  const results = searchResults({
    results: [
      { url: 'https://quillbase.dev/a', title: 'A', site_name: 'quillbase.dev', snippet: 'x' },
      { url: 'javascript:alert(1)', title: 'B' },
      { title: 'C' },
    ],
  })
  expect(results.map(result => result.title)).toEqual(['A'])
  expect(() => searchResults({ error: 'no' })).toThrow()
})

test('a fetched page gives lines and text only, and a failure gives its code', () => {
  expect(
    fetched({
      results: [{ title: 'Intern', text: '<h1>Intern</h1><script>steal()</script><p>Paid.</p>' }],
      errors: [],
    }),
  ).toEqual({ title: 'Intern', lines: ['Intern', 'Paid.'] })
  expect(fetched({ results: [], errors: [{ error: 'login_required' }] })).toEqual({
    error: 'login_required',
  })
})

test('the Agent gets a fixed goal and a step limit that the price counts', () => {
  const request = agentRequest('https://quillbase.dev/careers')
  expect(request.url).toBe('https://quillbase.dev/careers')
  expect(request.agent_config.max_steps).toBe(MOST_STEPS - 1)
  for (const rule of ['Do not sign in', 'Do not fill', 'Read only']) {
    expect(request.goal).toContain(rule)
  }
  expect(dollars(MOST_STEPS)).toBe('$0.24')
  expect(dollars(4)).toBe('$0.064')
  expect(dollars(0)).toBe('$0.00')
})

test('what the Agent returns is checked before use', () => {
  const found = agentFound({
    openings: [
      {
        title: 'Data Intern',
        company: 'Quillbase',
        link: 'https://quillbase.dev/j/1',
        lines: ['Open to 2028 batch.', '<b>Paid</b>'],
      },
      { title: 'Bad link', company: 'Q', link: 'javascript:alert(1)', lines: [] },
      { title: 7 },
    ],
  })
  expect(found?.map(one => [one.title, one.url])).toEqual([
    ['Data Intern', 'https://quillbase.dev/j/1'],
    ['Bad link', null],
  ])
  expect(found?.[0]?.lines).toEqual(['Open to 2028 batch.', '<b>Paid</b>'])
  expect(agentFound('I did it')).toBeNull()
  expect(agentFound(null)).toBeNull()
})
