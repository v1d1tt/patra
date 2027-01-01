# Sources

What Patra reads, under which terms, and what it does not read. The facts about terms and robots.txt are from 2026-12-31 and 2027-01-01.

## How Patra reads

- Only when a person asks, and each Source at most once in 4 hours.
- At most 1 request a second for one host (2 for Ashby), with the name `internship-reader/1.0`.
- No key, no account, no form, no personal data.
- Only tech internships in India, remote for India or for the world, or abroad with help for the work permit.

## The Sources

| Source            | What we read                                                                                                                                                      | Terms or license                                                                                                                                                                                  | Openings on 2027-01-01                 |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Himalayas         | Its API: internships open to India, and open to the whole world                                                                                                   | [Terms](https://himalayas.app/terms): name Himalayas, keep its apply link, do not pass the jobs to other job sites                                                                                | 30                                     |
| Ashby             | The public job board API, for the companies in `src/server/sources/boards.json`                                                                                   | [API page](https://developers.ashbyhq.com/docs/public-job-posting-api): made for a company's own careers page. It says nothing about other sites. Its robots.txt answers 401, so it gives no rule | 6                                      |
| Greenhouse        | The public job board API, same list                                                                                                                               | [API page](https://developers.greenhouse.io/job-board.html): the same. robots.txt closes only `/embed/`                                                                                           | 13                                     |
| Lever             | The public postings API, same list                                                                                                                                | [Read me](https://github.com/lever/postings-api): 'These jobs may be scraped by third parties'                                                                                                    | 3                                      |
| Workable          | The public widget API, same list                                                                                                                                  | [Help page](https://help.workable.com/hc/en-us/articles/115012771647): made for a company's own careers site                                                                                      | 2                                      |
| Dreamwork list    | [dreamworkhq/Open-Tech-Internships-2027](https://github.com/dreamworkhq/Open-Tech-Internships-2027)                                                               | MIT                                                                                                                                                                                               | 23                                     |
| IITian Vibes list | [iitian-vibes/India-Tech-Internships](https://github.com/iitian-vibes/India-Tech-Internships), `data/desk.json`                                                   | CC BY 4.0 for the data                                                                                                                                                                            | 12                                     |
| Dougal Paw list   | [dougal-paw/internships-2027](https://github.com/dougal-paw/internships-2027)                                                                                     | CC BY 4.0 for the data                                                                                                                                                                            | 2                                      |
| Zshah101 list     | [zshah101/Automated-List-Of-Summer-2027-and-Fall-2026-Tech-Internships](https://github.com/zshah101/Automated-List-Of-Summer-2027-and-Fall-2026-Tech-Internships) | MIT                                                                                                                                                                                               | 0, all were already on a company board |

The same internship from two Sources is shown once. The Find page names each Source and gives the license of each list.

## Text behind a link in a list

A list gives a title, a place and a link. The link comes from a stranger, so Patra opens it only in these cases:

- The link is a Greenhouse, Lever, Ashby or Workable job. Patra asks the API of that board.
- The host and path are on the fixed list in `src/server/sources/pages.ts`. Each of those hosts allowed the page in its robots.txt on 2027-01-01, and the page has a `JobPosting` block for search engines. Patra reads only that block. Https only, no redirect to another host, at most 2 MB.

The terms of most of the 17 company job-page hosts were not read, only their robots.txt.

For all other links the Opening says that Patra has only the title and the place.

## What we do not read

| Site                                                      | Why                                                                     |
| --------------------------------------------------------- | ----------------------------------------------------------------------- |
| SmartRecruiters                                           | Its robots.txt closes the API to all bots except LinkedIn               |
| Internshala, Unstop                                       | The terms forbid it, or the site refuses programs                       |
| Jobs on ycombinator.com                                   | The terms forbid it                                                     |
| Amazon, Google, Rubrik, Zoho Recruit, Oracle career pages | No `JobPosting` block that we could read, or a redirect to another host |
| Thales, MMC, Cars24 career pages                          | robots.txt forbids it                                                   |
| SimplifyJobs, speedyapply lists                           | No license, so link only                                                |
| vanshb03, devsunite lists                                 | Link only: the tags or the origin of the rows could not be trusted      |
| Remotive, Remote OK, Jobicy, Landing.jobs, Get on Board   | robots.txt forbids it, or nothing there is open to India                |

## Programs

| Program                                | Study years                                                                                                        | Dates                                                                                    | Official page                                           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Google Summer of Code 2027             | Any. 18 or older                                                                                                   | Apply from 15 to 30 March                                                                | https://developers.google.com/open-source/gsoc/timeline |
| LFX Mentorship                         | Any. 18 or older                                                                                                   | No open term found                                                                       | https://mentorship.linuxfoundation.org                  |
| MLH Fellowship                         | Not for India. The FAQ asks 'Why is the application not open for the India/APAC region?' (read on 2027-01-01)      |                                                                                          | https://fellowship.mlh.io/faq                           |
| JNCASR Summer Research Fellowship 2027 | First to third year of B.Tech in engineering, physical, materials and life sciences. Computer science is not named | The page gives no closing date. Two months between April and July, 12,500 rupees a month | https://www.jncasr.ac.in/academic/fandeprogrammes/srfp/ |
| IIT Kanpur SURGE 2027                  | Students of other colleges: 5th or 6th semester                                                                    | Not open yet                                                                             | https://iitk.ac.in/ooa/surge/                           |
