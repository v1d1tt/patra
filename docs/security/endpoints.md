# Routes of the server

Each route of the server has one row for each method: the files in `src/pages/api` and `src/pages/.well-known`, and `src/pages/mcp.ts`. `tests/unit/endpoints.test.ts` fails when a row is missing.

All routes are open to everyone, so each row says what a stranger can do with it. In front of all routes, the host allows 100 requests in a minute for each address.

| Route           | Method | Input                                                                        | What it returns                                                                        | Limit                                                                                                             | Risk and answer                                                                                                                                                |
| --------------- | ------ | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/openings` | GET    | none                                                                         | The Shared List. Public data only, without the full text of a Posting.                 | The host keeps the answer for 5 minutes.                                                                          | Load on the database: one query, kept by the host.                                                                                                             |
| `/api/refresh`  | POST   | none                                                                         | One line for each step.                                                                | Each Source once in 4 hours, for all visitors together.                                                           | A flood of reads at a Source: the check and the start are one SQL statement, so only one caller wins.                                                          |
| `/api/health`   | GET    | none                                                                         | `{"ok":true}`                                                                          | Kept for 1 minute.                                                                                                | None: it says only that the database answers.                                                                                                                  |
| `/api/vault`    | GET    | The lookup id of a Locked Copy in `authorization: Bearer`.                   | The bytes of the copy and its version as `etag`, or 404.                               | 100 requests a minute for each address, as all routes.                                                            | A guess of a lookup id: it has 256 bits. A copy of the database has only the hash of it, and bytes that only the Vault Code opens.                             |
| `/api/vault`    | PUT    | The lookup id, a condition (`if-none-match: *` or `if-match`) and the bytes. | 201 or 204 with the new version. 412 when the condition does not fit, 428 without one. | 512 KB for a copy. 200 new copies a day for all. No new and no larger copy when all copies hold more than 300 MB. | A flood that fills the database: the day count and the size are checked in the statement that writes. Two writers: only the one with the current version wins. |
| `/api/vault`    | DELETE | The lookup id.                                                               | 204, also when there is no copy.                                                       | As all routes.                                                                                                    | Only a person with the Vault Code can make the lookup id, so a stranger cannot delete a copy.                                                                  |
| `/api/connect` | GET | `client_id` and `redirect_uri` of a request to connect. | The name of the app and the host that gets the answer, or 400 and why not. | As all routes. | A stranger makes the server read an address: only `https://claude.ai` and `https://chatgpt.com`, no redirect, 5 seconds, 64 KB. It sends nothing of a Student. |
| `/api/connect` | POST | The lookup id of a Locked Copy as bearer. The lookup id of a code, the Vault Code locked with that code, the client and its address, the PKCE challenge, the address of `/mcp`. | 201 with no body. 400, 401, 404 (no copy) or 409 (10 connections). | 8 KB. 10 connections for one Vault. A code lives 5 minutes. | Somebody with the lookup id but no Vault Code cannot make a working connection: the server checks that the locked code opens this copy. |
| `/api/token` | POST | A form of OAuth: a code with its verifier, or a refresh token. | An access token and a refresh token, or an error of RFC 6749. | 8 KB. Each parameter once. | A guess of a code or token: 256 bits. A stolen code is useless without the verifier and works once. A used refresh token ends the connection after 60 seconds. No cookie, and `no-store`. |
| `/api/connections` | GET | The lookup id as bearer. | For each connection: id, name, host, day it was made, last use. | As all routes. | It holds no token and nothing of the Vault. |
| `/api/connections` | DELETE | The lookup id as bearer, and `id`. | 204, also when there is no such connection. | As all routes. | The delete names the Vault too, so nobody ends a connection of another Student. |
| `/.well-known/oauth-protected-resource` | ALL | none | The address of `/mcp` and its issuer. Public. | As all routes. | None: it reads no database. CORS is open, as RFC 9728 expects. |
| `/.well-known/oauth-protected-resource/mcp` | ALL | none | The same. | As all routes. | The same. |
| `/.well-known/oauth-authorization-server` | ALL | none | The addresses and methods of the sign-in. Public. | As all routes. | The same. |
| `/mcp` | ALL | An access token as bearer, and a call of MCP. | The result of a tool. 401 without a good token. 403 for a web page that is not on the list. The tools delete nothing and send nothing. | 256 KB. No stream stays open. As all routes. | A stolen access token opens one Vault for at most 1 hour, and the Student can disconnect it. The Vault Code is in memory only while the request runs. Lines of postings can try to steer the app: each result says that they are data. |

## Rules of `/api/vault`

- The lookup id comes only in the header, never in the address, so that it is not in logs.
- The server saves SHA-256 of the lookup id, the bytes, a version and three times. It saves no name, no address and no account.
- No cookie. Each answer has `cache-control: no-store`.
- Without the header, or with another shape of it, the answer is 401.
- A copy that nobody read or changed for 18 months is deleted when somebody makes a new copy.
- A page of another site cannot call it: the browser asks first (CORS), and the server does not agree.

## The sign-in of an Assistant

docs/adr/0004 has the decision.

- A token is also the key. The database holds its lookup id and the Vault Code locked with it, so a copy of the database opens no Vault.
- The server accepts only clients whose description is on `claude.ai` or `chatgpt.com`, and sends a code only to an address in that description.
- The page `/connect` asks the Student before a code exists. No page of another site can put it in a frame (`frame-ancestors 'none'`).
- No route here writes a code, a token, a lookup id or a value of a Vault to a log. An error is logged by its kind only.
- `/connect` is the one page without `Cross-Origin-Opener-Policy: same-origin` (`vercel.json`). An app can open the sign-in in a window of its own, and the header would cut that window from the app. The app then gets no answer. The page keeps all other headers, it cannot be framed, and it reads nothing from the window that opened it.

## Forms from other places (`security.checkOrigin`)

Astro refuses a form POST that a browser sends from another site: it looks at `Sec-Fetch-Site` and `Origin`. This check stays on. The request to `/api/token` comes from the server of the app or from a program, with neither header, and Astro lets it pass. Patra has no cookie, so no site can act for a Student with a form.
