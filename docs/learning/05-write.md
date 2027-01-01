# 05 Write

The student picks a company and gives one true fact about it, the Hook. Patra starts the letter with that fact and marks each sentence: yellow when it is true for this company only, a red line when it could go to anyone. No model reads the letter.

## How it runs

1. `src/client/write.tsx` is the start: a form for any company, the letters so far, the young companies in `src/data/companies.json`, and the companies that hire on Hacker News. `startLetter` in `src/client/letters.ts` saves an empty Letter and opens `/write#<id>`. An Opening on the page Find calls the same function.
2. `src/client/hook-finder.tsx` asks for the Hook. `src/client/public-sites.ts` asks Hacker News and GitHub for news of the company, straight from the browser. `src/lib/hook.ts` and `src/lib/hiring.ts` turn the answers into short lists.
3. `src/lib/starter.ts` makes the first text from the Hook, one Proof, the free time and the question that the posting leaves open.
4. While the student types, `marked` in `src/lib/letter.ts` gives each sentence a mark, and `check` in `src/lib/letter-check.ts` runs 14 small rules. `src/client/letter-editor.tsx` draws the marks behind a normal text field.
5. `src/lib/draft-pack.ts` makes a text with the Hook, the facts and the rules. The student pastes it into their own Claude or ChatGPT.
6. For slides, `src/client/deck-file.ts` makes a PowerPoint file in the browser. 'I sent it' puts the company in Track, with the day to write again.

## Choices

- **The fact comes before the text.** A tool cannot know if a letter is good. It can see if a sentence shares words with a fact about the company, so Patra asks for the fact first and measures that.
- **Fixed rules, no model.** The same letter gives the same findings each time, it costs nothing, and the letter stays in the browser.
- **Marks behind the text field.** A `textarea` cannot color a part of its text. The page draws the same text with marks in a layer behind it, with the same font and width, so both break their lines at the same places. Screen readers skip the layer, because the findings say the same in words.
- **The page makes the download link.** pptxgenjs can start the download itself, but its link has an inline style, and the Content Security Policy blocks that. So the package makes only the bytes.
- **A small reader for Hacker News.** With htmlparser2 the script of the page was 87 KB, without it 35 KB. These posts have few tags, so a few lines of code take the first line. The page shows it as text.

Packages: pptxgenjs 4.0.1, loaded on the click only. It brings image-size, and `package.json` sets that to 2.4.0 because older ones have two security notices.

## Questions

**How does the tool know that a sentence is generic?** It compares. A sentence belongs to the company when it shares two words that carry meaning with the Hook, or one rare word such as `v4.0`. It is the student's own when it has a link, a Proof or the free time in it. The rest could go to anyone. The tool can be wrong, so only the first sentence must pass. The others give a tip.

**Why does the browser ask GitHub and Hacker News, and not the server?** These sites count requests for each address, and behind a server all visitors would share one. The server also never learns which company a student writes to.

**What stops an AI draft from inventing facts?** The Draft Pack allows only the facts in it, and `hasKnownNumbers` asks about each number that is in neither the Hook nor the Profile. It cannot find an invented name or claim, so the student must read the draft.
