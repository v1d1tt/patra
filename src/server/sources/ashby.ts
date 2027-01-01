import { type AshbyJob, ashbyList, ashbyPosting, boardAddress } from '../../lib/boards.ts'
import { boardSource, INTERN, shared } from './board.ts'
import boards from './boards.json' with { type: 'json' }
import { getJson } from './get.ts'

export const ashbyJobs = shared(async (token, signal) =>
  ashbyList(await getJson(boardAddress.ashby(token), signal)),
)

export const isAshbyIntern = (job: AshbyJob) =>
  job.employmentType === 'Intern' || INTERN.test(job.title)

export const ashby = boardSource({
  id: 'ashby',
  name: 'Ashby',
  home: 'https://www.ashbyhq.com',
  boards: boards.ashby,
  jobs: ashbyJobs,
  isIntern: isAshbyIntern,
  posting: ashbyPosting,
})
