import { createServer } from 'node:http'
import { himalayasPage } from '../fixtures/himalayas.ts'
import * as fake from '../fixtures/sources.ts'

const raw = '/raw.githubusercontent.com'
const page = new URL(fake.PAGE)

/** One address of the real host, as `/<host><path>`, and what the stand-in answers. */
const answers: Record<string, unknown> = {
  [`${raw}/dreamworkhq/Open-Tech-Internships-2027/main/data/international-listings.json`]:
    fake.dreamworkFile,
  [`${raw}/dreamworkhq/Open-Tech-Internships-2027/main/data/listings.json`]: { listings: [] },
  [`${raw}/iitian-vibes/India-Tech-Internships/main/data/desk.json`]: fake.iitianFile,
  [`${raw}/dougal-paw/internships-2027/main/internships.json`]: fake.dougalFile,
  [`${raw}/zshah101/Automated-List-Of-Summer-2027-and-Fall-2026-Tech-Internships/main/data/jobs.json`]:
    fake.zshahFile,
  // The board of the invented company, and one board of each system that boards.json names.
  '/boards-api.greenhouse.io/v1/boards/example/jobs': fake.greenhouseBoard,
  '/boards-api.greenhouse.io/v1/boards/figma/jobs': fake.greenhouseBoard,
  '/api.ashbyhq.com/posting-api/job-board/notion': fake.ashbyBoard,
  '/apply.workable.com/api/v1/widget/accounts/richpanel-1': fake.workableBoard,
}

/** An invented Assistant, for the test of a connection. */
const own = `http://localhost:${process.argv[2]}`
const assistant = {
  client_id: `${own}/assistant/client.json`,
  client_name: 'Invented Assistant',
  redirect_uris: [`${own}/assistant/callback`],
}

/** Stands in for the real Sources, so that the tests never call them. */
createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost')
  const send = (status: number, body: string, type = 'application/json') => {
    response.writeHead(status, { 'content-type': type })
    response.end(body)
  }
  if (url.pathname === '/assistant/client.json') return send(200, JSON.stringify(assistant))
  if (url.pathname === '/assistant/callback') {
    return send(200, '<!doctype html><title>The app has the answer</title>', 'text/html')
  }
  if (url.pathname === `/${page.host}${page.pathname}`)
    return send(200, fake.jobPage(), 'text/html')
  if (url.pathname === '/himalayas.app/jobs/api/search') {
    const world = url.searchParams.has('worldwide')
    const answer = world
      ? { totalCount: 0, jobs: [] }
      : himalayasPage(Number(url.searchParams.get('page')))
    return send(200, JSON.stringify(answer))
  }
  // One Source that fails, so that the page can say so.
  if (url.pathname.startsWith('/api.lever.co/')) return send(403, '{}')
  const answer = answers[url.pathname]
  send(answer ? 200 : 404, JSON.stringify(answer ?? null))
}).listen(Number(process.argv[2]))
