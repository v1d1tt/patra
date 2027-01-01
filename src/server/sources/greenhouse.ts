import {
  boardAddress,
  type GreenhouseJob,
  greenhouseList,
  greenhousePosting,
} from '../../lib/boards.ts'
import { boardSource, INTERN, shared } from './board.ts'
import boards from './boards.json' with { type: 'json' }
import { getJson } from './get.ts'

/*
  One call with all texts. A light list and then one call for each internship would take
  more than 90 seconds at one request a second.
*/
export const greenhouseJobs = shared(async (token, signal) =>
  greenhouseList(await getJson(boardAddress.greenhouse(token), signal)),
)

export const isGreenhouseIntern = (job: GreenhouseJob) => INTERN.test(job.title)

export const greenhouse = boardSource({
  id: 'greenhouse',
  name: 'Greenhouse',
  home: 'https://www.greenhouse.com',
  boards: boards.greenhouse,
  jobs: greenhouseJobs,
  isIntern: isGreenhouseIntern,
  posting: greenhousePosting,
})
