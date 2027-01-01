# 08 Check and Search

Two pages for openings that are in no Source. **Check a posting** reads a text or a link that the Student brings. **Search the web** finds pages with the Student's own TinyFish key.

## How it runs

1. `/check`, a text: `src/lib/found.ts` cuts it into lines. The Reader (`facts.ts`) finds the Facts, `placeInText` (`place.ts`) finds the Place in a 'Location:' line, and `judge` gives the Verdict. No request leaves the page.
2. `/check`, a link: `src/client/posting.ts` loads at that moment. For Ashby, Greenhouse, Lever or Workable, `src/lib/boards.ts` says which address to ask and reads the answer. The server uses the same file for the Shared List.
3. Another link: with a saved key, TinyFish Fetch gives the page as HTML, and `linesOfHtml` keeps only the text.
4. `src/lib/traps.ts` looks for six signs of a trap. Each sign keeps the exact line.
5. `/search`: `src/lib/search.ts` makes the question from the Profile. `src/client/tinyfish.ts` sends it. A link that the Shared List has is not shown.
6. The Paid Step: `startAgent` starts one run, shows each step, and then asks TinyFish how many steps it counted.

## The hosts in `connect-src`

The Content Security Policy lets a page talk only to hosts in `astro.config.ts`.

- `api.ashbyhq.com`, `boards-api.greenhouse.io`, `api.lever.co`, `apply.workable.com`: one job for a link on `/check`.
- `api.search.tinyfish.ai`, `api.fetch.tinyfish.ai`, `agent.tinyfish.ai`: the Student's own key, on `/search` and for other links.

## Choices

- **The key has its own name in `localStorage`, outside the Vault.** So it is never in a Locked Copy or in a file that the Student takes out. Its name starts with `patra.`, so 'Delete all' removes it. Tests open a Locked Copy and a file and look for the key.
- **The highest price is a limit that TinyFish keeps.** The run asks for `max_steps` 14. TinyFish takes one more step to write the answer, so the button says 15 steps. The limit needs the beta program of TinyFish. An account outside it gets 403, and Patra does not run without the limit.
- **No form around the paid button.** In a form, the Enter key in a field presses the button. Here only the button starts a run.
- **Stop cancels the run at TinyFish.** A closed page would stop only the display. So Patra also cancels when the page is left.
- **Some sites are shown and never read.** LinkedIn, Internshala, Unstop, Y Combinator, Indeed and Glassdoor forbid tools. Patra keeps their links and does not send them to Fetch or to the agent.
- **No sign is not 'safe'.** The rules know six signs. The page says only that it found none of them. The fee rule looks at each part of a line, so 'we never ask for a fee' gives no sign and 'no experience needed, fee Rs 499' does.
- **The Place comes only from a line about the location.** A city in another line can be the head office. No Place gives 'Ask first', which is better than a wrong 'You can take it'.
- **Less code for a pasted text.** HTML to text moved to `src/lib/html.ts`. The reader of HTML, the board rules and zod load only when a link is read.

No new package, and no new route of the server.

## Questions

**Why does the browser ask the job boards and not your server?** A server that opens any link of a stranger can be used to reach private addresses. The browser can reach only what the Student can reach. These four APIs allow calls from other pages, and the server stays out.

**How do you know that the run cannot cost more than the button says?** TinyFish enforces `max_steps`. The price counts one more step, which TinyFish takes to write its answer. If the account cannot set the limit, TinyFish refuses the whole request, and Patra does not send one without it.

**Can a page that the agent reads give it orders?** It can try. The goal is fixed in our code and says to read only, with no sign-in and no form. The agent has no key and no data of the Student. What it returns is checked with zod, shown as text, and marked as lines to check on the page.

**What can an attacker do with script on your site and the key?** Script on the same origin can read `localStorage`. So the defense is to have no such script: a strict Content Security Policy, no script from another site, and no `innerHTML` with text from outside. The Student can forget the key at any time.
