# Patra

Patra finds tech internships that a student in India can take. For each one it shows the exact line of the posting that lets you in or stops you. Then it helps you write a first message that fits only that company.

Live: https://getpatra.vercel.app

[![The demo video: a notice board with tech internships for students in India](docs/demo/poster.jpg)](docs/demo/patra.mp4)

The picture opens the demo video.

The name is a pun in Hindi. पात्र is the person who is eligible. Take one stroke out and it is पत्र, a letter.

## Why

Many postings for interns are closed to many students. The reason is one line in a long text: a graduation year, a work permit, 'final year only'. It is easy to miss until the application is written, so Patra looks for it first.

## Features

- [Find](https://getpatra.vercel.app/find): openings from nine public sources, sorted into 'You can take it', 'Ask first' and 'You cannot take it'. Each answer shows the line that decides. When the posting says nothing, Patra gives you the question to ask.
- [Programs](https://getpatra.vercel.app/programs): 69 student programs, such as Summer of Code and research internships, with their dates and rules.
- [Check](https://getpatra.vercel.app/check): paste a posting from a chat group, or its link. Patra judges it and looks for signs of a trap, such as a registration fee.
- [Search](https://getpatra.vercel.app/search): a search of the whole web with your own TinyFish key. A paid step starts only after you see its highest price and agree.
- [Write](https://getpatra.vercel.app/write): Patra strikes out each sentence that could go to any company, and marks the one that only this company can get. It also makes a short PowerPoint deck.
- [Track](https://getpatra.vercel.app/track): what you sent, what comes next and on which day, with a calendar file.
- [You](https://getpatra.vercel.app/you): one code joins your phone and your laptop, and there is no account.
- [Assistant](https://getpatra.vercel.app/guide/assistant): your own Claude or ChatGPT can read your list, track openings and save drafts over MCP. It cannot delete anything or send a message.

| Find                                                                                   | Check a posting                                                                |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| ![The list of openings, each with the line that decides in yellow](docs/demo/find.png) | ![A posting from a chat group with three signs of a trap](docs/demo/check.png) |

## How it works

```mermaid
flowchart LR
  S[Nine public sources] -->|only when someone asks| R[Reader: fixed rules]
  R -->|facts with their lines| DB[(Postgres)]
  DB --> V[Verdict, in the browser]
  P[Your profile, in the browser] --> V
  P <-->|locked with your code| DB
  A[Your Claude or ChatGPT] -->|OAuth and MCP| T[Eight tools]
  T --> DB
```

Three decisions shaped the code:

1. The Reader never returns a fact without the line that it came from, and it never rewrites a line. A student can check every answer.
2. There is no daily job. A visitor starts a read, and each source then rests for four hours. The server has no paid key, so the site costs nothing when nobody uses it.
3. Your data stays in your browser. If you want it on a second device, the browser locks a copy with your code before the server gets it. The token of a connected assistant is also a key, so a stolen database opens nothing. The [decision records](docs/adr) name the limits of this.

The stack is Astro with Preact islands, TypeScript, plain CSS, Postgres with plain SQL, and functions on Vercel. [docs/PRD.md](docs/PRD.md) gives the reason for each part and what it was compared with.

## How good is it?

The answer comes from fixed rules, so it can be measured. I fixed the rules, and then ran them once on 60 postings that they had never seen. Patra gave the same answer as the labels for 51 to 57 of the 60, depending on the year of the student and the place of the work. Twice it said 'You can take it' when it should have said 'Ask first'. It never said 'You cannot take it' by mistake. An AI system made the labels, and no person has checked them.

The full tables and the method are in [docs/reader-test.md](docs/reader-test.md).

About 900 unit tests and 200 browser tests run on each pull request. The browser tests also look for accessibility errors and for console errors, at the size of a desktop and of a phone.

## Run it

You need Node 24 or newer. You need no key and no database server.

```bash
npm ci
npm run build
LOCAL_DB_DIR=.data/postgres node dist/server/entry.mjs
```

Open http://localhost:4321 and choose 'Look for new openings'. For development, use `npm run dev`.

| Command         | What it does                                                            |
| --------------- | ----------------------------------------------------------------------- |
| `npm test`      | Unit tests, on a real Postgres inside Node                              |
| `npm run e2e`   | Browser tests on a built site, with invented openings                   |
| `npm run check` | All checks of CI: format, lint, types, unit tests, build, browser tests |

## Sources

Openings come from [Himalayas](https://himalayas.app), from the job boards of companies on Ashby, Greenhouse, Lever and Workable, and from four open lists on GitHub. [docs/sources.md](docs/sources.md) lists every site that was checked, and why Patra uses it or not. Sites that forbid bots are not read.

## Limits

- The rules can be wrong. Read the line before you trust the answer.
- The list covers the boards that Patra knows, not every internship.
- Patra was built for students in India, so the rules know Indian words for study years best.

## License

Copyright (C) 2026-2027 Vidit Arora. The code is under the [GNU AGPL-3.0](LICENSE), version 3 only. If you run a changed copy as a website, you must give its visitors the source code.

The typeface Anek is under the [SIL Open Font License](src/assets/fonts/OFL.txt). The text of a posting belongs to the company that wrote it, and this license does not cover it.

## History

Patra replaces Opening Radar. The old code is at the tag [`v0-opening-radar`](https://github.com/v1d1tt/patra/tree/v0-opening-radar).
