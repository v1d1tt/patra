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

## The second round

The rules met postings that they had not seen, and made errors. The errors of that half then made the rules better.

- **The same words in other forms were the main gap.** 'B.Tech 3rd year, final years' states study years as much as '3rd year students' does. A rule now reads a degree or a label before the years.
- **Only the words of a year say which year.** 'Final year students may join in the first week' gave years 1 to 4, because 'first' stood in the line.
- **A wish is not a demand.** 'We give preference to students in their final year' stopped students who may apply.
- **'Rising senior' names the year after the summer.** The Reader keeps the year that the line names, and `src/lib/verdict.ts` counts the student one year more.
- **A new rule needs a look at many postings.** The 528 postings without labels showed two wrong stops that no labelled posting had: a finished bachelor next to a pursued master, and an 'E-Verify' line read as a refusal.
- **A found posting can say 'WFH'.** `src/lib/place.ts` reads a whole line of such words, not the word inside a sentence.

## Questions

**Why patterns and not a language model?** The Reader must give the exact line and must give the same answer each time. A pattern does both and costs nothing. The test script can measure a model against it, and a model goes in only if it removes half of the errors that matter, adds no wrong 'You can take it' and costs less than 1 dollar a month.

**How do you know the rules work?** Half of the labelled postings were used to write the rules. That half says nothing about other postings, so the other half, from other companies, measured them once. Then that half made the rules better, so a third set measures them next.

**What is the worst error, and what do you do against it?** A wrong 'You can take it'. The test shows it alone, for three students. In the rules, doubt gives no Fact, and questions, wishes and company stories are left out.

**What is a catastrophic backtracking, and did you have it?** A pattern with open gaps can try a very large number of ways to match one line before it fails. Two gaps without a bound did this. Now each gap has a bound.
