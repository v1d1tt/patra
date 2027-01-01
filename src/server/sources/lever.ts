import { boardAddress, type LeverJob, leverList, leverPosting } from '../../lib/boards.ts'
import { boardSource, INTERN, shared } from './board.ts'
import boards from './boards.json' with { type: 'json' }
import { getJson } from './get.ts'

export const leverJobs = shared(async (token, signal) =>
  leverList(await getJson(boardAddress.lever(token), signal)),
)

export const isLeverIntern = (job: LeverJob) =>
  INTERN.test(job.text) || INTERN.test(job.categories?.commitment ?? '')

export const lever = boardSource({
  id: 'lever',
  name: 'Lever',
  home: 'https://www.lever.co',
  boards: boards.lever,
  jobs: leverJobs,
  isIntern: isLeverIntern,
  posting: leverPosting,
})
