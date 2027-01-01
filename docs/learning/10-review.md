# 10 Review

Somebody who had not built the code read all of it after the slices, as an attacker and as an unlucky Student. Each fault got a proof on the running code first, then a test that failed, then the fix.

## What was wrong

- **A new device could wipe the Profile of all devices.** The start page saves the year at the first press. That made the Profile of the new device the newer one, and the newer one wins. Now `useCode` in `src/client/copy.ts` lets the Profile of the copy win when a device joins. After that, the newer one wins again.
- **One failed read deleted what Patra knew.** When the page of a job was busy, the row was saved without lines, and a 'You cannot take it' became 'Ask first'. Now `save` in `src/server/refresh.ts` keeps the lines, the Facts and the last day of the last good read.
- **One bad posting stopped its whole Source.** Postgres cannot keep a NUL or half of an emoji in `jsonb`. `readPostings` in `src/server/reader.ts` removes them, and drops a date that is not a date.
- **One very long line could hold the server.** The time of some rules grows with the square of the length of the line: 2.7 seconds for 80 KB. `readFacts` skips a line of more than 2,000 characters.
- **One connection could fill the database with refresh tokens.** Now it keeps the newest 200.
- **A full browser said 'saved'.** `localStorage.setItem` throws when there is no room. Now the page says that the last change is not saved.
- **The Assistant could replace a step in the Student's own words.** Now the old words go to the notes.
- **Postings stayed for ever.** Now a posting that is gone for 60 days is deleted.

## What stays a limit

The server makes at most 60 new Locked Copies a day for all callers together, and holds at most 300 MB of them. A stranger can use up the 60 of a day. Then a new Student cannot make a copy until tomorrow, but loses nothing: the data is in the browser. A limit for each address would need the addresses of visitors, and Patra keeps none.

## Questions

**Why did the tests not find the lost Profile?** They joined a device that held records, but not one on which the Student had just pressed the first button. The merge did what its rule says. The rule was wrong for this moment, so a test of the rule alone could not fail.

**Why delete the old refresh tokens, when a used one shows a theft?** A used token that comes back ends the connection, so the used ones must stay for some time. An app that asks each hour needs 8 days to reach 200. An older stolen token opens nothing, because its row is gone.
