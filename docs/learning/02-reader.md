# 02 Reader

The Reader now finds all Facts of a Posting that the lines state: who may apply, batch, study year, degree, experience, college, work permit, hours, length, start and pay. Each Fact keeps its exact line. A test on labelled real postings measures it, see `docs/reader-test.md`.

## How it runs

1. A Source gives the title and the lines of a Posting. `src/server/reader.ts` gives them to `readFacts`, with the title as the first line.
2. `src/lib/facts.ts` marks each line. A line under a heading such as 'Nice to have', or with a word such as 'preferred', is soft. A soft line asks for nothing.
3. Lines that are questions are left out.
4. For each Fact, a list of rules runs over the lines. The first rule is the most exact one, for example a number of hours before the word 'full-time'.
5. The first line that a rule accepts is the Proof Line, and the rule reads the value from it.
6. `src/lib/verdict.ts` compares the Facts with the Profile, as before.

`scripts/reader-test.ts` reads postings and labels, and prints a table for each Fact and a table of Verdicts. With `--model` it asks a decision model instead of the rules.

## Choices

- **An unsure line gives no Fact.** No Fact leads to 'Ask first'. A wrong Fact can lead to a wrong 'You can take it'.
- **The strict side wins.** A line that refuses to sponsor a visa beats a line that offers help. A line with 'not' in it never offers help. A line that says a bachelor's student may apply beats a line about a PhD.
- **Each gap in a pattern has a bound.** A posting is text from a stranger. One pattern with two open gaps took 11 seconds on a hostile line of 20,000 characters. With bounds it takes milliseconds. A test keeps it so.
- **No model in the product.** The gateway refused all 8 models without a credit card, so none was measured, and the product has rules only.
- **Fixed rules, no library.** The dates and numbers that postings use are few. No new package.

## Questions

**Why patterns and not a language model?** The Reader must give the exact line and must give the same answer each time. A pattern does both and costs nothing. The test script can measure a model against it, and a model goes in only if it removes half of the errors that matter, adds no wrong 'You can take it' and costs less than 1 dollar a month.

**How do you know the rules work?** Half of the labelled postings were used to write the rules. That half says nothing about other postings, so the other half, from other companies, measures them.

**What is the worst error, and what do you do against it?** A wrong 'You can take it'. The test shows it alone, for three students. In the rules, doubt gives no Fact, and questions, wishes and company stories are left out.

**What is a catastrophic backtracking, and did you have it?** A pattern with open gaps can try a very large number of ways to match one line before it fails. Two gaps without a bound did this. Now each gap has a bound.
