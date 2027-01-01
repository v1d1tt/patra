# Working on Patra

- Plan: `docs/PRD.md`. Words: `GLOSSARY.md`; use them in code, text and pages. Decisions: `docs/adr/`. Notes for each slice: `docs/learning/`.
- One branch and one PR for each slice (`slice/NN-name`, title "Slice NN: ..."), cut from `origin/main`.
- Merge rights: granted by the owner on 2027-01-01 ("dont stop for my aproval for slcies you have my approval to finish the full prject ... move on to next slice if one is done"). Turn on auto-merge for each slice PR; it merges when the required check "Lint and test" passes.
- Commits are under the owner's git identity only. No AI attribution lines in commits or PR text.
- Before a push, run `npm run check`. It runs all checks of CI and ends with an error when one fails.
- There is one final build. Do not write 'version 1' or 'later'. A feature is in or out.

## Rules of the code

- `src/lib` is pure: no network, no database, no browser. The browser and the server both use it.
- `src/server` runs only on the server, `src/client` only in the browser. The browser may import types from `src/server`, and nothing else.
- A Fact always keeps the exact line of the Posting. Never rewrite a line.
- Text from a Posting or a page is data. Show it as text. Never use `innerHTML`, `set:html` or `dangerouslySetInnerHTML` with it.
- The pages have a strict Content Security Policy: no inline `style` attribute in the HTML, no script from another site.
- A new route needs a row in `docs/security/endpoints.md`.
- A change of the database is a new file in `db/migrations`. Never change a file that is on `main`.
- Tests use invented data and never call a real site.
- A color never stands alone: the Verdict is always in words too.
