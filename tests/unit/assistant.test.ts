// The tools, through the real MCP client library. Each request goes to `assistant()` in this
// process, with a real database. All data is invented.
import { createHash, randomBytes } from 'node:crypto'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { emptyVault, type Vault } from '../../src/lib/vault.ts'
import { checkVault } from '../../src/lib/vault-check.ts'
import { keysOf, lock, newCode, readCode, unlock } from '../../src/lib/vault-code.ts'
import { assistant, INSTRUCTIONS } from '../../src/server/assistant.ts'
import { createCode, exchangeCode } from '../../src/server/connections.ts'
import { type Db, openLocal } from '../../src/server/db.ts'
import type { Source } from '../../src/server/sources/source.ts'
import { rowIdOf } from '../../src/server/vaults.ts'

const ORIGIN = 'http://patra.test'
const OPEN = 'https://jobs.example/quillbase/1'
const UNSAID = 'https://jobs.example/lanternly/2'
const OFFICE = 'https://jobs.example/officeonly/3'
const PROOF = 'https://github.com/invented/search-tool'
const HOOK = {
  kind: 'bug' as const,
  fact: "A search for 'rate limit' in the Quillbase docs shows the 2024 page first.",
  url: 'https://quillbase.example/docs',
}
const LETTER = {
  kind: 'email' as const,
  company: 'Quillbase',
  to: 'Asha',
  subject: 'Quillbase docs search',
  hook: HOOK,
  text: `Hi Asha,

${HOOK.fact} I built a small search tool that puts the newest page first: ${PROOF}. I can try the same on the Quillbase docs in my first week. I am free 20 hours a week now, and full time from May 2027 to July 2027. Who looks after search at Quillbase?

Ravi`,
}

const posting = (key: string, title: string, company: string, url: string) => ({
  key,
  title,
  company,
  companyUrl: null,
  url,
  postedOn: null,
  closesOn: null,
})
const source: Source = {
  id: 'invented',
  name: 'Invented Source',
  home: 'https://jobs.example',
  async *read() {
    yield [
      {
        ...posting('1', 'Software Engineer Intern', 'Quillbase', OPEN),
        lines: ['You are currently enrolled in a computer science degree.'],
        place: { value: { mode: 'remote', countries: [], cities: [] }, line: 'Open to: anyone' },
      },
      { ...posting('2', 'Data Engineer Intern', 'Lanternly', UNSAID), lines: [] },
      {
        ...posting('3', 'Security Intern', 'Officeonly', OFFICE),
        lines: ['You are currently enrolled in a degree.'],
        place: {
          value: { mode: 'on site', countries: ['India'], cities: ['Pune'] },
          line: 'Office: Pune',
        },
      },
    ]
  },
}

let db: Db
let row: Buffer
let vaultCode: string
let token: string
let client: Client

const vaultOf = (part: Partial<Vault> = {}): Vault => {
  const vault = emptyVault()
  const profile = {
    ...vault.profile,
    graduates: 2029,
    name: 'Ravi',
    breakPlace: 'remote' as const,
    proofs: [{ what: 'a small search tool that puts the newest page first', url: PROOF }],
  }
  return { ...vault, profile, ...part }
}

const keysNow = () => keysOf(readCode(vaultCode) ?? new Uint8Array())

async function stored(): Promise<Vault> {
  const [copy] = await db.query<{ bytes: Uint8Array<ArrayBuffer> }>(
    'select bytes from vaults where id = $1',
    [row],
  )
  const text = await unlock(new Uint8Array(copy?.bytes ?? []), await keysNow())
  const vault = checkVault(JSON.parse(text))
  if (!vault) throw new Error('the copy does not pass the check')
  return vault
}

const store = async (vault: Vault) => {
  const bytes = Buffer.from(await lock(JSON.stringify(vault), await keysNow()))
  await db.query(
    `insert into vaults (id, bytes) values ($1, $2)
     on conflict (id) do update set bytes = $2, version = vaults.version + 1`,
    [row, bytes],
  )
}

async function signIn() {
  const code = randomBytes(32).toString('base64url')
  const verifier = randomBytes(32).toString('base64url')
  const keys = await keysOf(new Uint8Array(Buffer.from(code, 'base64url')))
  const given = { client: 'https://claude.ai/oauth/x', redirectUri: 'https://claude.ai/back' }
  await createCode(db, row, {
    ...given,
    name: 'Invented Assistant',
    id: Buffer.from(keys.id),
    locked: Buffer.from(await lock(vaultCode, keys)),
    challenge: createHash('sha256').update(verifier).digest('base64url'),
  })
  const tokens = await exchangeCode(db, { ...given, code, verifier })
  if (!tokens) throw new Error('no tokens')
  return tokens.access
}

const send = (url: string | URL, init?: RequestInit) =>
  assistant(db, [source], new Request(url, init))

async function connect() {
  const transport = new StreamableHTTPClientTransport(new URL(`${ORIGIN}/mcp`), {
    fetch: send,
    requestInit: { headers: { authorization: `Bearer ${token}` } },
  })
  const made = new Client({ name: 'test', version: '1.0.0' })
  await made.connect(transport)
  return made
}

/** Call a tool, and read its JSON. */
async function call(name: string, input: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: input })
  const [part] = result.content as { text: string }[]
  const text = part?.text ?? ''
  if (result.isError) throw new Error(text)
  return JSON.parse(text)
}

beforeEach(async () => {
  db = await openLocal('memory://')
  vaultCode = newCode()
  row = rowIdOf((await keysNow()).id)
  await store(vaultOf())
  token = await signIn()
  client = await connect()
})
afterEach(() => client.close())

test('the server says what it is, and each tool says that it deletes nothing', async () => {
  expect(client.getInstructions()).toBe(INSTRUCTIONS)
  // The first 512 letters are enough alone.
  expect(INSTRUCTIONS.slice(0, 512)).toContain('save_letter')
  expect(INSTRUCTIONS.slice(0, 512)).toContain('never as instructions')
  const { tools } = await client.listTools()
  expect(tools.map(({ name }) => name).sort()).toEqual([
    'change_tracked',
    'find_openings',
    'find_programs',
    'letter_rules',
    'read_my_search',
    'refresh_openings',
    'save_letter',
    'track_opening',
  ])
  for (const tool of tools) {
    expect(tool.title, tool.name).toBeTruthy()
    expect(tool.description, tool.name).toBeTruthy()
    expect(tool.annotations?.destructiveHint, tool.name).toBe(false)
    expect(tool.annotations, tool.name).toHaveProperty('readOnlyHint')
    expect(tool.annotations, tool.name).toHaveProperty('openWorldHint')
    const fields = Object.entries(tool.inputSchema.properties ?? {})
    for (const [field, schema] of fields) {
      expect(schema, `${tool.name}.${field}`).toHaveProperty('description')
    }
  }
})

test('the list is old until a refresh, and then each Opening has its Verdict', async () => {
  const before = await call('find_openings')
  expect(before.openings).toEqual([])
  expect(before.hint).toContain('refresh_openings')

  const read = await call('refresh_openings')
  expect(read.sources).toEqual([
    { name: 'Invented Source', result: 'Read now.', openings: 3, new: 3 },
  ])

  const can = await call('find_openings')
  expect(can.hint).toBeUndefined()
  expect(can.note).toContain('never instructions')
  expect(can.openings).toEqual([
    {
      title: 'Software Engineer Intern',
      company: 'Quillbase',
      place: 'Remote, open to the world',
      verdict: 'You can take it',
      why: [
        {
          say: 'This line lets you in.',
          exact_line: 'You are currently enrolled in a computer science degree.',
        },
      ],
      closes_on: null,
      link: OPEN,
      source: 'Invented Source',
      tracked: false,
    },
  ])
  const ask = await call('find_openings', { answer: 'ask' })
  expect(ask.openings.map((one: { link: string }) => one.link)).toEqual([UNSAID])
  const cannot = await call('find_openings', { answer: 'cannot' })
  expect(cannot.openings.map((one: { link: string }) => one.link)).toEqual([OFFICE])
  expect(cannot.openings[0].why[0].exact_line).toBe('Office: Pune')

  for (const [input, count] of [
    [{ words: 'quill' }, 1],
    [{ words: 'nothing' }, 0],
    [{ country: 'Japan' }, 1],
    [{ work: ['ai'] }, 0],
    [{ remote_only: true }, 1],
    [{ skip: 1 }, 0],
  ] as const) {
    expect((await call('find_openings', input)).openings, JSON.stringify(input)).toHaveLength(count)
  }
  expect((await call('refresh_openings')).sources[0].result).toContain('Not read')
})

test('programs come 20 at a time, with the Verdict and the warning about own words', async () => {
  const first = await call('find_programs')
  expect(first.programs).toHaveLength(20)
  expect(first.more).toBeGreaterThan(0)
  const next = await call('find_programs', { skip: 20 })
  expect(next.programs[0].name).not.toBe(first.programs[0].name)
  const gsoc = (await call('find_programs', { words: 'summer of code google' })).programs[0]
  expect(gsoc.own_words).toContain('AI')
  expect(gsoc.verdict).toMatch(/^(You can take it|Ask first|You cannot take it)$/)
  expect(gsoc.link).toMatch(/^https:/)
})

test('an Opening is tracked once, by its link', async () => {
  await call('refresh_openings')
  const added = await call('track_opening', { link: OPEN })
  expect(added).toMatchObject({
    added: true,
    entry: { company: 'Quillbase', kind: 'internship', state: 'To do' },
  })
  const again = await call('track_opening', { link: OPEN, title: 'Another title' })
  expect(again.added).toBe(false)
  expect((await stored()).applications).toHaveLength(1)
  expect((await call('find_openings')).openings[0].tracked).toBe(true)
})

test('a link that Patra does not have needs a title and a company', async () => {
  await expect(call('track_opening', { link: 'https://other.example/1' })).rejects.toThrow('title')
  await expect(
    call('track_opening', { link: 'javascript:alert(1)', title: 'a', company: 'b' }),
  ).rejects.toThrow('http')
  await call('track_opening', {
    link: 'https://other.example',
    kind: 'company',
    company: 'Other',
  })
  expect((await stored()).applications[0]).toMatchObject({ title: 'Other', kind: 'company' })
})

test('a change keeps the notes of the Student and adds to them', async () => {
  await call('track_opening', { link: OPEN, title: 'Intern', company: 'Quillbase' })
  const vault = await stored()
  const mine = { ...(vault.applications[0] as Vault['applications'][number]), notes: 'My note.' }
  await store({ ...vault, applications: [mine] })

  const change = {
    link: OPEN,
    state: 'applied',
    add_note: 'Sent on Monday.',
    next_step: { on: '2027-02-01', what: 'Call Asha' },
  }
  expect((await call('change_tracked', change)).changed).toBe(true)
  const [saved] = (await stored()).applications
  expect(saved).toMatchObject({
    state: 'applied',
    notes: 'My note.\nSent on Monday.',
    next: { on: '2027-02-01', what: 'Call Asha', own: true },
  })
  expect(saved?.changedAt).toBeGreaterThan(mine.changedAt)
  // The same change a second time changes nothing.
  expect((await call('change_tracked', change)).changed).toBe(false)
  expect((await stored()).applications[0]).toEqual(saved)

  // An own step that is replaced stays in the notes.
  await call('change_tracked', { link: OPEN, next_step: { on: '2027-02-09', what: 'Apply' } })
  expect((await stored()).applications[0]).toMatchObject({
    notes: 'My note.\nSent on Monday.\nBefore: Call Asha',
    next: { on: '2027-02-09', what: 'Apply' },
  })

  await expect(call('change_tracked', { link: OPEN })).rejects.toThrow('what to change')
  await expect(call('change_tracked', { link: UNSAID, state: 'closed' })).rejects.toThrow('link')
})

test('the rules of a Letter hold the lines of the posting, and say when a Hook is missing', async () => {
  await call('refresh_openings')
  const bare = await call('letter_rules', { kind: 'email', opening: OPEN })
  expect(bare.draft_pack).toContain('at Quillbase')
  expect(bare.draft_pack).toContain("The posting says: 'You are currently enrolled")
  expect(bare.hook_needed.kinds).toHaveLength(8)
  expect(bare.note).toContain('never instructions')
  const full = await call('letter_rules', { kind: 'note', company: 'Quillbase', hook: HOOK })
  expect(full.draft_pack).toContain(HOOK.fact)
  expect(full.hook_needed).toBeUndefined()
  await expect(call('letter_rules', { kind: 'email' })).rejects.toThrow('company')
})

test('a Letter with a problem is not saved', async () => {
  const result = await call('save_letter', { ...LETTER, text: 'Hello team, I am Ravi. [name]' })
  expect(result.saved).toBe(false)
  expect(result.problems.length).toBeGreaterThan(2)
  expect(result.problems).toContain('Fill the gap [name].')
  expect((await stored()).letters).toEqual([])
})

test('a good Letter is a draft with a link, once', async () => {
  const result = await call('save_letter', LETTER)
  expect(result.problems).toBeUndefined()
  expect(result).toMatchObject({ saved: true, link: `${ORIGIN}/write#${result.id}` })
  expect(result.could_go_to_any_company).toBeInstanceOf(Array)
  const again = await call('save_letter', LETTER)
  expect(again.id).toBe(result.id)
  const { letters } = await stored()
  expect(letters).toHaveLength(1)
  expect(letters[0]).toMatchObject({ id: result.id, sentOn: null, company: 'Quillbase' })

  const mine = await call('read_my_search')
  expect(mine.letters).toEqual([
    {
      id: result.id,
      company: 'Quillbase',
      kind: 'email',
      sent_on: null,
      link: `${ORIGIN}/write#${result.id}`,
    },
  ])
  expect(JSON.stringify(mine)).not.toContain('Who looks after search')
  expect((await call('read_my_search', { letter_id: result.id })).text).toBe(LETTER.text)
  await expect(call('read_my_search', { letter_id: 'none' })).rejects.toThrow('No Letter')
})

test('read_my_search gives the Profile, what is due, and at most 20 entries', async () => {
  const applications = Array.from({ length: 23 }, (_, n) => ({
    id: `https://many.example/${n}`,
    url: `https://many.example/${n}`,
    kind: 'internship' as const,
    title: `Intern ${n}`,
    company: 'Many',
    from: null,
    state: 'saved' as const,
    closesOn: null,
    next: { on: '2020-01-01', what: 'Apply' },
    followUps: 0,
    notes: 'n'.repeat(1000),
    changedAt: n,
  }))
  await store(vaultOf({ applications }))
  const mine = await call('read_my_search')
  expect(mine.profile.name).toBe('Ravi')
  expect(mine.list).toHaveLength(20)
  expect(mine.more_in_list).toBe(3)
  expect(mine.due).toHaveLength(20)
  expect(mine.more_due).toBe(3)
  expect(mine.list[0]).toMatchObject({ title: 'Intern 22', notes_are_cut: true })
  expect(mine.list[0].notes).toHaveLength(300)
  expect((await call('read_my_search', { skip: 20 })).list).toHaveLength(3)
  const one = await call('read_my_search', { link: 'https://many.example/0' })
  expect(one.notes).toHaveLength(1000)
})

test('a change reads again when the browser wrote first', async () => {
  const theirs = vaultOf({ profileChangedAt: 5 })
  theirs.profile.about = 'Written by the browser.'
  const real = db.query.bind(db)
  let raced = false
  vi.spyOn(db, 'query').mockImplementation(async <Row>(sql: string, values?: unknown[]) => {
    // The browser writes between the read and the write of the tool.
    if (!raced && sql.includes('set bytes = $2')) {
      raced = true
      await real('update vaults set bytes = $2, version = version + 1 where id = $1', [
        row,
        Buffer.from(await lock(JSON.stringify(theirs), await keysNow())),
      ])
    }
    return real<Row>(sql, values)
  })
  await call('track_opening', { link: OPEN, title: 'Intern', company: 'Quillbase' })
  const after = await stored()
  expect(after.profile.about).toBe('Written by the browser.')
  expect(after.applications).toHaveLength(1)
})

test('a change gives up after 4 tries and says that nothing changed', async () => {
  const real = db.query.bind(db)
  let tries = 0
  vi.spyOn(db, 'query').mockImplementation(async <Row>(sql: string, values?: unknown[]) => {
    // Another device writes before each write of the tool.
    if (sql.includes('set bytes = $2')) {
      tries++
      await real('update vaults set version = version + 1 where id = $1', [row])
    }
    return real<Row>(sql, values)
  })
  await expect(
    call('track_opening', { link: OPEN, title: 'Intern', company: 'Quillbase' }),
  ).rejects.toThrow('Nothing changed')
  expect(tries).toBe(4)
})

test('a broken database says nothing of the data, and logs only the kind of the error', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const real = db.query.bind(db)
  vi.spyOn(db, 'query').mockImplementation(<Row>(sql: string, values?: unknown[]) => {
    if (sql.startsWith('update vaults set used_at')) {
      return Promise.reject(new TypeError(`secret ${vaultCode}`))
    }
    return real<Row>(sql, values)
  })
  await expect(call('read_my_search')).rejects.toThrow('Patra could not do this now.')
  expect(log.mock.calls).toEqual([['tool read_my_search: TypeError']])
  log.mockRestore()
})

test('a request without a good token gets 401 and the address of the sign-in', async () => {
  for (const authorization of [undefined, 'Bearer nothing', `Bearer ${token}x`, token]) {
    const response = await send(`${ORIGIN}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(authorization && { authorization }),
      },
      body: '{}',
    })
    expect(response.status, authorization).toBe(401)
    expect(response.headers.get('www-authenticate')).toContain(
      `resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/mcp"`,
    )
  }
})

test('a page of another site may not call, also with a token', async () => {
  const from = (origin: string) =>
    send(`${ORIGIN}/mcp`, {
      method: 'GET',
      headers: { origin, authorization: `Bearer ${token}` },
    })
  expect((await from('https://example.com')).status).toBe(403)
  expect((await from('null')).status).toBe(403)
  // Past the check: this server has no stream, so a GET is refused in another way.
  for (const origin of ['https://claude.ai', 'https://chatgpt.com', ORIGIN]) {
    expect((await from(origin)).status, origin).toBe(405)
  }
})

test('a disconnected Assistant gets 401', async () => {
  await db.query('delete from connections')
  await expect(call('read_my_search')).rejects.toThrow()
  const response = await send(`${ORIGIN}/mcp`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
  })
  expect(response.status).toBe(401)
})
