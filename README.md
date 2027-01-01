# Patra

Find the tech internships that a student in India can take. Each one shows the exact line of the posting that lets you in, stops you, or is missing. Then write a first message that fits only that company.

Live: https://getpatra.vercel.app

Patra has two meanings in Hindi, one stroke apart: पात्र (eligible) and पत्र (a letter). The project replaces Opening Radar, which is still here at the tag [`v0-opening-radar`](https://github.com/v1d1tt/patra/tree/v0-opening-radar).

## Status

The first slice works: ask for openings, see the line that decides, and keep the ones you act on. The plan and the next slices are in [docs/PRD.md](docs/PRD.md).

## Run it

You need Node 24 or newer. No key and no database server.

```bash
npm ci
npm run build
LOCAL_DB_DIR=.data/postgres node dist/server/entry.mjs
```

Open http://localhost:4321 and choose 'Look for new openings'. For development, use `npm run dev`.

| Command                            | What it does                                          |
| ---------------------------------- | ----------------------------------------------------- |
| `npm test`                         | Unit tests, on a real Postgres inside Node            |
| `npm run e2e`                      | Browser tests on a built site, with invented openings |
| `npm run lint` and `npm run types` | Format, lint and types                                |

## Sources

Openings come from the public API of [Himalayas](https://himalayas.app). All sites that we checked, and why we use them or not, are in [docs/sources.md](docs/sources.md).
