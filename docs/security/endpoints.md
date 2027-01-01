# Routes of the server

Each file in `src/pages/api` has one row for each method. `tests/unit/endpoints.test.ts` fails when a row is missing.

All routes are open to everyone, so each row says what a stranger can do with it. In front of all routes, the host allows 100 requests in a minute for each address.

| Route           | Method | Input | What it returns                                                        | Limit                                                   | Risk and answer                                                                                       |
| --------------- | ------ | ----- | ---------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `/api/openings` | GET    | none  | The Shared List. Public data only, without the full text of a Posting. | The host keeps the answer for 5 minutes.                | Load on the database: one query, kept by the host.                                                    |
| `/api/refresh`  | POST   | none  | One line for each step.                                                | Each Source once in 4 hours, for all visitors together. | A flood of reads at a Source: the check and the start are one SQL statement, so only one caller wins. |
| `/api/health`   | GET    | none  | `{"ok":true}`                                                          | Kept for 1 minute.                                      | None: it says only that the database answers.                                                         |
