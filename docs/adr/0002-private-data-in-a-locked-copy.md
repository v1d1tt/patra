# Private data stays in the browser, with a Locked Copy on the server

The Vault is open only in the Student's browser. The browser locks it with the Vault Code and sends only the Locked Copy to the server. The data then works on more than one device, needs no account, and we cannot read it.

## Considered options

- Sign-in and a normal database. A lost secret is no problem there. But the server then holds private data that it can read, and each visitor needs an account.
- Only the browser, with a backup file. This is the simplest. But Safari deletes such data after 7 days of use without a click on the site (https://webkit.org/tracking-prevention/), and this tool is not used each day.

## Consequences

- Nobody can reset a lost Vault Code. The data in the Locked Copy is then lost.
- The server cannot make a Verdict, because it does not know the Profile. The browser gets the Shared List and makes the Verdicts itself.
- An Assistant that works through the server cannot read the Vault. How it saves and changes Applications is still open.
