import { boardAddress, type WorkableJob, workableList, workablePosting } from '../../lib/boards.ts'
import { boardSource, INTERN, shared } from './board.ts'
import boards from './boards.json' with { type: 'json' }
import { getJson } from './get.ts'

export const workableJobs = shared(async (token, signal) =>
  workableList(await getJson(boardAddress.workable(token), signal)),
)

export const isWorkableIntern = (job: WorkableJob) =>
  INTERN.test(job.title) || INTERN.test(job.employment_type ?? '')

export const workable = boardSource({
  id: 'workable',
  name: 'Workable',
  home: 'https://www.workable.com',
  boards: boards.workable,
  jobs: workableJobs,
  isIntern: isWorkableIntern,
  posting: workablePosting,
})
