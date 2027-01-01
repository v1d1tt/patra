# 04 Track and You

Track shows what to do next for each Application, and puts the dates in a calendar. You holds the Profile, and it can keep a Locked Copy, so that the same Vault is on a phone and on a computer. The server cannot read it.

## How it runs

1. `src/pages/track.astro` loads `src/client/track.tsx`. `src/lib/next-step.ts` says what to do and when: apply 2 days before the closing date, write again after 6 days, once more after 7, then close it.
2. `src/lib/calendar.ts` makes an `.ics` file and the Google Calendar links. The browser makes the file, so no date goes to a server.
3. `src/pages/you.astro` loads `src/client/you.tsx`. It makes a Vault Code: 16 random bytes as 26 letters (`src/lib/vault-code.ts`).
4. `src/client/copy.ts` gets the copy, merges it with this browser (`src/lib/merge.ts`) and puts it back. It does this when a page opens, 2 seconds after the last change, when the page becomes visible and when the network comes back.
5. `/api/vault` calls `src/server/vaults.ts`. The table has the hash of a lookup id, bytes, a version and times.
6. What comes from a copy or a file passes `src/lib/vault-check.ts` before use.
7. A Letter that is marked 'I sent it' on Write gets its day and its next step from the same `next-step.ts`.

## Choices

- **Two keys from one code.** HKDF gives a lookup id and an AES-GCM key from the same 16 bytes, with different `info` words. The server gets the lookup id. It says nothing about the key. No salt and no slow hash: the code is random and has 128 bits, so nobody can guess it. A password would need both.
- **The id is in the lock.** The lookup id is the additional data of AES-GCM, so the bytes of one copy do not open as another one.
- **A version instead of a lock.** A write says which version it read (`if-match`). The check and the write are one SQL statement. The loser gets 412, reads again, merges and writes.
- **The newer change wins for each record.** A removal is kept with its time, so an old copy cannot bring a record back. The tests merge thousands of random Vaults in each order.
- **A change is always newer than what it changes.** Its time is at least 1 ms after the old one, so a device with a slow clock can still edit what it sees.
- **A copy that is gone is not made again.** Somebody deleted it. Only the Student can ask for a new one.
- **A table counts the new copies of each day.** `count(*)` in a condition is not safe when two callers run at once, because neither sees the row of the other. A counter row is locked, so they wait for each other.
- **One tab at a time.** The Web Locks API makes sync and delete wait for each other, so a delete never meets a write of another tab.
- **zod without `new Function`.** The Content Security Policy forbids it, so `jitless` is on.

No new package. zod 4.6.7 was there and is now used. The script of the copy is about 28 KB after compression, mostly zod. It loads only on You, and for a Student who has a copy.

## Questions

**What can a person who steals the database do?** They have hashes of lookup ids and bytes locked with AES-GCM-256. Without the Vault Code they can read nothing. They cannot even ask the server for a copy, because the server wants the lookup id and stores only its hash.

**What can the server still do wrong?** It can delete a copy or give an old one back. It cannot read or change one. A wrong change fails to open. It could also send other script to the browser, which is true for each web page with encryption.

**Two devices change the same note. What happens?** The record with the newer time wins, as a whole. The other text is lost. Changes of different records both stay. A merge of single fields would need a time for each field, and one Student does not type on two devices at once.

**Why does the server limit the size of the table and not only of one copy?** 512 KB for each copy and 200 new copies a day still add up. So above 300 MB no write may add bytes, and a copy can still shrink or keep its size.
