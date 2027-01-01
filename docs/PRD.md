# The plan

Words with a capital letter are in `GLOSSARY.md`. Decisions that are hard to change are in `docs/adr/`.

## The problem

A student in India who looks for a tech internship reads many postings that they cannot take: another country, another batch, a finished degree. The line that decides is deep in the text, or it is not there. On 1 January 2027, Himalayas had 178 internships open to India. 31 of them were tech, and only 9 of those said who may apply.

Then the student writes to companies, and the message could go to any company. Such a message gets no answer.

## The idea

Patra has two meanings in Hindi, one stroke apart. पात्र: eligible. पत्र: a letter. The tool does both, and asks for proof in both.

1. **Can you take it?** Each Opening shows the exact line that lets you in or stops you. When the line is missing, it says what to ask.
2. **Would they answer it?** Each Letter must hold a fact that is true only for that company, and a proof of your own work.

## Who it is for

Tech students in India who want part-time remote work in the term and remote or on-site work in the break, in India or abroad. The owner of the project is the first user and has no special rights.

## What it does

| Part     | What the Student can do                                                                            |
| -------- | -------------------------------------------------------------------------------------------------- |
| Find     | See Openings with a Verdict and the Proof Line. Start a Refresh. Choose the kinds of work.         |
| Programs | See student programs with their dates and rules, with the same Verdict.                            |
| Check    | Paste a Found Posting or its link, and get the Verdict.                                            |
| Search   | Search the open web with an own TinyFish key. Accept the highest price before a Paid Step.         |
| Write    | Choose a company, find a Hook, build an email, a LinkedIn note, a message or a deck, and check it. |
| Track    | Keep Applications with their state, next step and dates. Put the dates in a calendar.              |
| You      | Fill the Profile, keep a Locked Copy, connect an Assistant, take the data out, delete it.          |
| Guide    | Read short pages on what works, with sources.                                                      |

Not part of it: automatic sending, a score of the Student, a result tracker with charts, full-time jobs, any read of a site that forbids it.

## How it behaves

- It reads Sources only when a person asks, and each Source at most once in 4 hours (ADR 3).
- It never says 'You can take it' without a Proof Line. The line is always the exact text of the Posting.
- Plain rules make the Verdict, so the same input gives the same answer. The Verdict is made in the browser, because the server does not know the Profile (ADR 2).
- The Reader has fixed rules only. A comparison with decision models did not run, because the gateway asks for a card (`docs/reader-test.md`). Cost: $0.
- The companies that hire in India are the company boards in `src/server/sources/boards.json`. There is no table of companies in the database.
- Search and Fetch of TinyFish cost nothing only on its free plan, up to a daily limit.
- A Letter is written by the Student or by the Student's own Assistant. The tool gives facts and rules, and checks the result without AI.
- All parts work without an account. A part that needs something, such as a key, says so before the Student starts.
- While nobody uses it, nothing runs.

## Stack

| Part          | Choice                         | Usual choice        | Why                                                                                                   |
| ------------- | ------------------------------ | ------------------- | ----------------------------------------------------------------------------------------------------- |
| Pages         | Astro 7                        | Next.js             | Nearly all pages are finished in the build. Only the parts that react to the Student load script.     |
| Browser parts | Preact 11 with signals         | React               | The parts are small: one state, a few lists. Preact is a fraction of the size and has the same model. |
| Style         | Plain CSS with own tokens      | Tailwind            | One strong look with few rules. The look is the brand, so a kit would get in the way.                 |
| Data          | Neon Postgres, SQL files, `pg` | An ORM              | Few tables and few queries. The atomic start of a Refresh is one SQL statement.                       |
| Local data    | PGlite                         | Docker              | A fresh clone and each test run on real Postgres inside Node, with no setup.                          |
| Host          | Vercel, region Singapore       |                     | Free, next to the database, and it stops at its limits.                                               |
| Checks        | Biome, Vitest, Playwright, axe | ESLint and Prettier | One fast tool for format and lint.                                                                    |

## Private data and safety

- The Vault stays in the browser. The Locked Copy on the server is encrypted in the browser first.
- No key of any person reaches the server (ADR 1).
- Each route has a row in `docs/security/endpoints.md`, and a test fails when a row is missing.
- Text from a Posting is data. It is shown as text, never as HTML, and never as an instruction to a model.

## Slices

Each slice ends with a page that works on the live site.

1. Skeleton: a Refresh, the list, the Verdict, 'Track it'.
2. Reader: all Facts, a labelled test set, fixed rules only.
3. Sources: company job boards and open job data.
4. Track and You: next steps, calendar, Profile, Locked Copy.
5. Write: companies, Hooks, Letters, the check, the deck.
6. Programs and Guide.
7. Assistant: use the tool from Claude or ChatGPT.
8. Check and Search.
9. Start page that explains the idea while you scroll, and search and social tags.
