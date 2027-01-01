# No paid key on the server

In the old version, the server held the owner's TinyFish key, so each visitor could spend the owner's money. In the new version, each Student uses their own key in their own browser, and the browser calls TinyFish directly. The owner does the same. TinyFish accepts such calls from any web page (checked on 2026-12-30 for Agent, Search and Fetch), so our server never sees a key.

## Considered options

- The owner's key on the server, with a limit for each visitor. A limit slows a loss but does not stop it: with 5 requests in 10 minutes, one visitor can still start about 30 searches an hour.
- Keys of visitors on the server. This is easier for them, but we must then protect the keys of other people.

## Consequences

- The Shared List can use only Sources that need no TinyFish key.
- A key stays in one browser. On a second device, the Student must enter it again.
- A script on our page could read the key, so the page must not load scripts from other sites.
