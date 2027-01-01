# 09 Start page

A visitor sees the word पात्र (one who may) hang from the black bar, picks the year of graduation, and reads why Patra is different: one line of a Posting decides, and one Letter can go to only one company. Nothing on the page is a picture of the tool. The demo runs the Reader, the Verdict and the letter check.

## How it runs

1. `src/data/start.ts` holds three invented Postings and one invented Letter. In the build, `readFacts` and `marked` read them. `tests/unit/start.test.ts` states what the page must say, so a change of a rule that changes the page fails a test.
2. `src/pages/index.astro` is finished in the build. All text is in the HTML. It loads two small browser parts from `src/client/start.tsx`: `Question` (the year and the button) and `Demo` (the Postings).
3. `Demo` calls `judge` from `src/lib/verdict.ts` with an empty Profile plus the chosen year. A change of the year draws the Verdicts again, and a hidden live line says them.
4. The button writes the year into the Profile through `src/client/vault.ts` and opens `/find`. Without JavaScript the button is a plain link to `/find`.
5. `src/styles/start.css` draws the large word, the marker, the strike and the falling stroke. The paths of the word are in `src/components/word.ts`, which the logo also uses.
6. `src/layouts/Page.astro` adds the social tags to each page, and `noindex` to the pages in `src/data/pages.ts`. `src/pages/sitemap.xml.ts` lists the other pages in the build. `public/` holds `robots.txt`, `og.png` and the icon for a phone.

## Choices

- **The scroll is the clock.** Motion uses CSS `animation-timeline: view()`. No script listens to the scroll and nothing runs by itself. A browser without it, or a reader who asks for less motion, sees the final state: both words, all marks drawn.
- **Longhands for the animations.** The minifier joined `animation` and `animation-timeline` into one line that browsers do not read. The built CSS had to be read to see it.
- **`view-timeline-inset: 0` on the band.** The page has a scroll padding for links to headings, and a view timeline obeys it. The stroke started to fall 32 px early. A browser test found this.
- **The first render takes the year of the build.** The HTML is made once. If the browser took its own clock for the first render, then in a new year the sentence and the Verdicts showed different years. An effect sets the browser's year, or the Profile's year, after that.
- **Trying a year keeps nothing.** Only the button writes the Profile.
- **The sitemap is a few lines of our own.** `@astrojs/sitemap` adds a package and needs the list of private pages too.
- **The social picture is a file.** It was drawn once with Playwright from the font and the paths of the logo. A route that draws it on each request would add code and a package for a picture that does not change.
- **JSON-LD needs no change of the security policy.** A data block is not run, so `script-src` does not apply. A browser test checks that the console has no message.

Script on the start page: 18,203 bytes compressed (gzip), measured by a browser test. The limit is 60,000.

Packages: none new.

## Questions

**How does the stroke fall without JavaScript?** The section is one and a half screens high and its content is sticky for the half screen. A named view timeline on the section maps that scroll to keyframes: the stroke turns and falls, the last letter moves 575 units left, and the caption changes in one step.

**Why not draw the three Postings as plain HTML with fixed answers?** Then the page could promise what the tool does not do. The demo calls the same `judge` as Find, and a test compares its answers for six years.

**What can go wrong when a page is rendered in the build and again in the browser?** Both renders must give the same first result, because Preact does not repair each difference: here the select kept the year of the build while the Verdicts used the year of the browser. A test moves the browser clock and checks the select, the words and the mark.

**How do you show a strike so that color is not the only sign?** The Verdict is always in words under the Posting, and each marked or struck sentence of the Letter has 'Marked' or 'Struck out' for a screen reader plus a reason that all can see.
