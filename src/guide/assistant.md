---

title: Use Patra from Claude or ChatGPT
description: Add Patra as a connector, and let your own Claude or ChatGPT work with your search.
order: 9
tools: [/you]
---

Your own Claude or ChatGPT can use Patra for you. It finds openings with the lines that decide, reads your list, adds to it and saves draft letters. It cannot delete anything and it cannot send anything. You send each letter yourself.

The address that you add is the same for all:

    https://getpatra.vercel.app/mcp

## Claude

1. In the browser, open the page for connectors. [Claude's steps](https://claude.com/docs/connectors/custom/remote-mcp), read 1 January 2027.
2. Choose 'Add', then 'Add custom connector'.
3. Enter the address above, then choose 'Continue' and 'Add'.
4. Choose 'Connect' if Claude shows it. A Patra page opens and asks you.

On the free plan you can add one custom connector. On a Team or Enterprise plan, an owner adds it first.

## ChatGPT

1. In the browser, open the plugins page of ChatGPT. [OpenAI's steps](https://developers.openai.com/api/docs/guides/developer-mode), read 1 January 2027.
2. Choose the plus button, then 'Add custom MCP server'.
3. Enter a name and the address above. Choose 'OAuth'.
4. Read the warning, agree, and choose 'Create as a plugin'. Then install the plugin.
5. In a chat, type '@' and choose it.

Your plan or your workspace can block this. OpenAI's page says more.

## Claude Code

Run this command, then run `/mcp`, choose 'patra' and sign in. [Claude Code's steps](https://code.claude.com/docs/en/mcp), read 1 January 2027.

    claude mcp add --transport http patra https://getpatra.vercel.app/mcp

## The Patra page that asks

The first time, Patra asks for your Vault Code if this browser has none. You can make one there, or write the code from your other device. Connect only when you started it yourself a moment ago. A link from another person that leads to this page can give that person your data.

## Three sentences to try

- 'Use Patra. Find internships that I can take, and show me the lines that decide.'
- 'Put the first one in my list, and set the next step for Friday.'
- 'Help me write an email to this company. Follow the rules from Patra and save it as a draft.'

Some programs can reject an application that an AI wrote. Patra says so for each of them. Write those yourself.

## What the server sees

Your data stays locked on the server. While your app asks, the server opens it for that one request and keeps no open copy. What the tools return goes to Claude or ChatGPT, under their terms.

## To stop

Open You and choose 'Disconnect' next to the app. It stops at once. 'Delete all' on the same page also ends each connection.
