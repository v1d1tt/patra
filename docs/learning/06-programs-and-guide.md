# 06 Programs and Guide

A visitor sees the student programs that they can apply to, with the dates and the line that decides. A short guide says what helps, with a source next to each number.

## How it runs

1. `src/data/programs.json` holds the programs. Each one was read from its own page on 1 January 2027. It has the same `Facts` as an Opening, so each Fact keeps the exact line of the page.
2. `src/pages/programs.astro` is finished in the build and loads one browser part, `src/client/programs.tsx`. That part imports the data file. No request leaves the browser for it.
3. `src/lib/program.ts` is pure. `when()` says what the dates mean on a given day. `judgeProgram()` calls `judge()` for the day on which the Student can apply.
4. `src/client/programs.tsx` puts each program in a group, sorts by the nearest date, and shows the Verdict with `VerdictView` and `TrackButton`.
5. The guide is Markdown in `src/guide/`. `src/content.config.ts` checks the head of each page. `src/pages/guide.astro` lists them and `src/pages/guide/[slug].astro` shows one. These pages load no script.

## Choices

- **The data is a file, not a table.** It changes only when a person reads the pages again. A file needs no database, no route and no cost, and a change of it is a change that a person reviews.
- **The page works for any day.** Nobody will edit the file each month. So `when()` never shows an old date as a coming one, and a test runs it for each day of 2027 and 2028.
- **The study year counts on the day to apply.** A student in year 2 today may be in year 3 when a program opens again.
- **A condition that the rules cannot check gives 'Ask first'.** Marks, a rank or a list of colleges are in `check`. The Verdict never says yes past one of these, and `check` never hides a line that stops the Student.
- **A fifth group, 'No dates'.** Many pages name no date. 'Look again' needs a month, so these would not be true there.
- **A page that a site did not let the tool read has no Fact.** The tool stops at that site and says so.
- **A source that could not be read is not cited.** Claims from such pages are not in the guide.

No new package. The guide uses the content collections that are part of Astro 7.5.7.

## Questions

**How do you know that a quoted line is on the page?** A script saved each page once and cut each line out of the saved text. A line that was not there stopped the script. The script is not in the repository, so a person who changes the data must check the line on the page.

**Why can the Verdict of a program be 'Ask first' when its line looks clear?** The line may be one of two rules. A program can name students and also ask for a minimum of marks. The rules can read the first and not the second, so the tool asks.

**What happens on 1 July 2028 with this file?** Each closing date is over, so each dated program says that the dates are over and in which month to look. The month comes from the last dates, so it is a guess.

**Why Markdown and not a component for the guide?** The pages are text. Markdown needs no script in the browser, and a test can count the words and check that each source link has its read date.
