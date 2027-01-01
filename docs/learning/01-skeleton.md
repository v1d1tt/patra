# 01 Skeleton

A visitor asks for openings. The server reads Himalayas, saves the tech internships with their Facts, and the browser makes the Verdict for this Student. One button puts an Opening in Track.

## How it runs

1. `src/pages/find.astro` is finished in the build. It loads one browser part, `src/client/find.tsx`.
2. `src/client/shared-list.ts` gets `/api/openings`. The host keeps this answer, so most visits never reach the database.
3. The button calls `POST /api/refresh`. `src/server/refresh.ts` takes the right to read each Source with one SQL statement, then reads the Source page by page (`src/server/sources/himalayas.ts`). Each step goes to the browser as one line of JSON.
4. `src/lib/text.ts` turns the HTML of a posting into lines. `src/lib/facts.ts` finds the lines that state a Fact. `src/lib/work.ts` drops titles that are not tech.
5. The browser loads the list again, and `src/lib/verdict.ts` compares the Facts with the Profile from `src/client/vault.ts`.

## Choices

- **One SQL statement starts a read.** `insert ... on conflict do update ... where ... returning` gives a row only to the caller that wins. Two visitors at the same moment cannot both start. A test runs three at once.
- **A read that gives nothing is an error.** If a site changes its format, we would else mark all its openings as gone.
- **The Verdict is made in the browser.** The server never sees the Profile.
- **PGlite in tests.** It is real Postgres compiled to WebAssembly, so `on conflict`, `jsonb_to_recordset` and intervals behave as in production.
- **The Verdict has three answers.** 'Ask first' says what to ask, because most postings do not say who may apply.

Packages: astro 7.5.7, preact 11.3.0, @preact/signals 2.12.0, pg 8.23.1, htmlparser2 12.0.0, @electric-sql/pglite 0.6.4.

## Questions

**What happens when two people press the button at the same time?** Both run the same `insert ... on conflict`. Postgres locks the row, the second one waits, then sees the new time, so its `where` is false and it gets no row. It tells the browser that the Source rests.

**Why not a timer that reads each night?** Nobody may read the result for weeks. In the old version three daily jobs ran for two months without a reader. See ADR 3.

**How do you stop a posting from running script on the page?** `linesOfHtml` keeps only text. Preact puts it in the page as text, and the Content Security Policy allows only the scripts of the build.
