# The token of an Assistant is also the key

A Student connects an Assistant with OAuth 2.1 and PKCE. Each Assistant Code (the code of the sign-in, an access token or a refresh token) is 32 random bytes, and it is also a key. The server keeps for each one only its lookup id and the Vault Code locked with its key.

So the server opens the Vault Code only while a request brings an Assistant Code:

1. The page `/connect` makes the code in the browser, locks the Vault Code with it, and sends the server only the lookup id of the code and the locked bytes.
2. `/api/token` gets the code, opens the Vault Code in memory, and locks it again with a key from each new token.
3. A call of a tool brings the access token. The server opens the Vault Code, reads the Locked Copy, answers, locks a change, and keeps nothing.

The keys, the lookup ids and the locks are the ones of the Locked Copy (`src/lib/vault-code.ts`). The app names itself with a Client ID Metadata Document. Only documents on `claude.ai` and `chatgpt.com` are accepted, and an answer goes only to an address in the document.

## Considered options

- A secret in the address of the connector. Simple, and no sign-in. But addresses end in logs and in the history of a browser, and the secret would open the data for ever.
- The server keeps the Vault Code. Tokens would be normal tokens. But then a copy of the database, or a person who reads it, opens each Locked Copy.
- A program on the computer of the Student that has the Vault Code. The server stays blind. But it does not work on a phone or in ChatGPT, and most Students do not install a program.

## Consequences

- While an Assistant is connected, the Student trusts the server at the moment of each request. A changed server could keep the Vault Code from such a request.
- The Student trusts Claude or ChatGPT with what the tools return. It leaves Patra and falls under their terms.
- A copy of the database opens nothing. It shows which apps are connected to a copy, and when.
- A stolen access token opens one Vault for at most 1 hour. When a refresh token is stolen, the thief and the app use the same one, and the later use ends the connection. 'Disconnect' on the page You ends it at once.
- A used refresh token works for 60 seconds more, because an answer can get lost. A thief who uses it in that time gets an own pair of tokens, and Patra does not see it. 'Disconnect' ends that pair too.
- 'Disconnect' ends the way through Patra. It does not change the Vault Code. A person who has an old token and an old copy of the database can still open the Vault Code with them.
- The server can now read and change a Vault during a request, so the rules of a change live in `src/lib/vault-change.ts` and both sides use them.
- A link to `/connect` that another person made can connect that person's app to the Student's data, if the app does not check who started the sign-in. The page says to connect only when the Student started it.
- The app of the Student must send a Client ID Metadata Document. Other apps cannot connect.
