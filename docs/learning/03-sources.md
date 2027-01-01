# 03 Sources

The Shared List now has internships from company job pages and from open lists, not only from Himalayas.

## How it runs

1. `src/server/refresh.ts` reads all Sources at the same time. Each has 90 seconds. One that fails keeps its old Openings.
2. `src/server/sources/all.ts` names the nine Sources.
3. A board Source (`ashby.ts`, `greenhouse.ts`, `lever.ts`, `workable.ts`) asks each company in `boards.json` for its jobs and keeps the internships. `board.ts` has what the four share.
4. A list Source (`lists.ts`) reads a list from GitHub and takes the rows that a student in India may reach. `pages.ts` reads the text behind each link, from the board API or from a job page on a fixed list.
5. `get.ts` is the one function that fetches: a pause between requests to one host, no redirect to another host, a size limit and a time limit.
6. `src/lib/place.ts` turns the words for a location into a Place.
7. `src/server/openings.ts` gives the list. `src/lib/same.ts` shows one internship once.

## Choices

- **A link in a list is not trusted.** Anyone can add a row to a public list. If Patra opened any link, a row could make the server call an address inside its own network. So only known board APIs and checked hosts are opened, with https, and a redirect to another host is refused.
- **Only the `JobPosting` block of a page is read.** Companies put it there for search engines. The rest of the page changes often and has menus and other jobs.
- **A row that cannot be read stays in the list.** The Student can still open it. The Verdict says that Patra has only the title and the place, and not that the posting 'does not say'.
- **No Place is better than a wrong Place.** `place.ts` gives nothing when a country is not certain. The worst mistake is 'remote, open to the world' for work that is open to one country.
- **A board that fails keeps its Openings.** One company among forty can be down. `keep` tells the save not to mark that company's Openings as gone. A board that answers 404 is gone, and its Openings leave.
- **One answer for each board and page.** A list often links to a board that a board Source reads. `shared` in `board.ts` keeps the answer for two minutes, so the host is asked once.
- **Duplicates go at reading time of the list, not at saving.** Each Source keeps its own rows. When one Source stops, the copy of another Source appears.
- **zod checks the shape of each answer.** One strange job is left out, and the rest is read.
- **No new migration.** 'Not read' is a posting without lines.

Package used for the first time: zod 4.6.7 (it was in `package.json` already).

## Questions

**How do you keep a stranger's link from making your server call private addresses?** The server opens a link only when its host is on a fixed list in the code, or it is a job on one of four board APIs, where only the token and the id come from the link. Https only. A redirect is not followed by `fetch`; the code checks the new address against the same rule first.

**Why do the sources not share one rate limit?** The limit is for one host, because each site sets its own. `get.ts` keeps for each host the time when it is free again, so two Sources that call Greenhouse wait for each other, and Lever does not wait.

**Two lists and a company have the same internship. How do you know?** The links are compared without the words that only count visits. Else the company and the title are compared without case, punctuation, 'Pvt Ltd' and season words, but only for two different Sources and only when the countries do not disagree.

**What does a Student see when one Source is down?** A sentence that names it and says that its old openings stay. The other Sources are not affected, because each has its own claim, time limit and error.
