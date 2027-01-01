import { createServer } from 'node:http'
import { himalayasPage } from '../fixtures/himalayas.ts'

/** Stands in for the real Sources, so that the tests never call them. */
createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost')
  const answer =
    url.pathname === '/himalayas' ? himalayasPage(Number(url.searchParams.get('page'))) : null
  response.writeHead(answer ? 200 : 404, { 'content-type': 'application/json' })
  response.end(JSON.stringify(answer))
}).listen(Number(process.argv[2]))
