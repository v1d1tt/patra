# The Reader test

How good is the Reader, and is a decision model worth its cost? This page shows the test and its result.

Run it:

```
node scripts/reader-test.ts <postings.json> <gold.json>
```

The two files hold the text of real postings. That text belongs to the companies, so the files are not in this repository.

## The postings

- 113 postings of 962 tech internships, from company job boards and from Himalayas.
- Picked at random with a fixed seed, from four groups: Himalayas, a place in India, a text that names a visa or a work permit, and all others. The groups make sure that the hard cases are in the set, so it is not a plain random sample.
- At most 2 postings from one company.
- Two halves. No company is in both. The rules were written with half A only (54 postings). The second half measures them.

## The labels

An AI system read each full text twice, in two separate runs, and wrote down each Fact with the numbers of the lines that prove it. No person has checked the labels yet. The two runs agreed on 97% of the answers. The rest was settled by a new reading.

The main label rules:

- Label only what the words state. If in doubt, leave it out.
- 'Students' is true when a person who studies now may apply. A bare 'Bachelor's degree in CS' says neither.
- A batch that is open at one end ends at 2000 or 2099.
- Experience counts only when it is required, not when it is preferred.
- 'Full-time' is 40 hours. 'Part-time' without a number is 10 to 30.
- 10 weeks are 2 months. 11 and 12 weeks are 3.
- 'Summer 2027' starts in May 2027.

## How to read the tables

'Found right' means the same value and one of the labelled lines. 'Invented' means that the text does not state the Fact.

The Verdict table compares the Verdict from the Reader with the Verdict from the labels, for a student of a bachelor's degree who lives in India, on 1 January 2027. The place comes from the Source and not from the Reader, so both sides get the same one: remote from anywhere, and also on site abroad, where the work permit counts.

A **false take** is a wrong 'You can take it'. It is the worst error.

## Half A

Half A was used to write the rules. So these numbers only show that the rules can say what these postings say. They do not show how good the Reader is on other postings.

### The rules before this work

| Fact       | Stated | Found right | Missed | Wrong value or line | Invented |
| ---------- | ------ | ----------- | ------ | ------------------- | -------- |
| students   | 38     | 28          | 8      | 2                   | 0        |
| batch      | 12     | 7           | 1      | 4                   | 0        |
| year       | 3      | 0           | 3      | 0                   | 0        |
| degree     | 3      | 0           | 3      | 0                   | 0        |
| experience | 0      | 0           | 0      | 0                   | 1        |
| college    | 1      | 0           | 1      | 0                   | 0        |
| permit     | 16     | 10          | 2      | 4                   | 4        |
| hours      | 13     | 0           | 13     | 0                   | 0        |
| months     | 24     | 0           | 24     | 0                   | 0        |
| starts     | 18     | 0           | 18     | 0                   | 0        |
| pay        | 30     | 0           | 30     | 0                   | 0        |

| Place of the work | Graduates | Same Verdict | False take | False cannot |
| ----------------- | --------- | ------------ | ---------- | ------------ |
| remote, anywhere  | 2027      | 42 of 54     | 6          | 3            |
| remote, anywhere  | 2028      | 40 of 54     | 6          | 5            |
| remote, anywhere  | 2030      | 43 of 54     | 6          | 2            |
| on site, abroad   | 2027      | 44 of 54     | 1          | 7            |
| on site, abroad   | 2028      | 44 of 54     | 0          | 8            |
| on site, abroad   | 2030      | 48 of 54     | 0          | 4            |

### The rules now

| Fact       | Stated | Found right | Missed | Wrong value or line | Invented |
| ---------- | ------ | ----------- | ------ | ------------------- | -------- |
| students   | 38     | 38          | 0      | 0                   | 0        |
| batch      | 12     | 12          | 0      | 0                   | 0        |
| year       | 3      | 3           | 0      | 0                   | 0        |
| degree     | 3      | 3           | 0      | 0                   | 0        |
| experience | 0      | 0           | 0      | 0                   | 0        |
| college    | 1      | 1           | 0      | 0                   | 0        |
| permit     | 16     | 16          | 0      | 0                   | 0        |
| hours      | 13     | 13          | 0      | 0                   | 0        |
| months     | 24     | 23          | 0      | 1                   | 0        |
| starts     | 18     | 15          | 2      | 1                   | 0        |
| pay        | 30     | 30          | 0      | 0                   | 0        |

| Place of the work | Graduates | Same Verdict | False take | False cannot |
| ----------------- | --------- | ------------ | ---------- | ------------ |
| remote, anywhere  | 2027      | 54 of 54     | 0          | 0            |
| remote, anywhere  | 2028      | 54 of 54     | 0          | 0            |
| remote, anywhere  | 2030      | 54 of 54     | 0          | 0            |
| on site, abroad   | 2027      | 54 of 54     | 0          | 0            |
| on site, abroad   | 2028      | 54 of 54     | 0          | 0            |
| on site, abroad   | 2030      | 54 of 54     | 0          | 0            |

Half A states no required experience and only 1 limit of college, 3 of degree and 3 of study year. These rows say very little.

## The second half

This half has 59 postings, and the rules did not change after this measurement. The weak Facts were students, college, study year and work permit. AI labellers read each posting and made the labels, and no person checked them.

| Fact       | Stated | Found right | Missed | Wrong value or line | Invented |
| ---------- | ------ | ----------- | ------ | ------------------- | -------- |
| students   | 49     | 34          | 11     | 4                   | 0        |
| batch      | 12     | 10          | 2      | 0                   | 0        |
| year       | 2      | 0           | 2      | 0                   | 1        |
| degree     | 4      | 4           | 0      | 0                   | 1        |
| experience | 0      | 0           | 0      | 0                   | 0        |
| college    | 3      | 0           | 3      | 0                   | 0        |
| permit     | 22     | 16          | 4      | 2                   | 2        |
| hours      | 16     | 11          | 5      | 0                   | 1        |
| months     | 24     | 18          | 3      | 3                   | 0        |
| starts     | 25     | 20          | 2      | 3                   | 2        |
| pay        | 32     | 25          | 5      | 2                   | 0        |

| Place of the work | Graduates | Same Verdict | False take | False cannot          |
| ----------------- | --------- | ------------ | ---------- | --------------------- |
| remote, anywhere  | 2027      | 49 of 59     | 1 (80)     | 1 (98)                |
| remote, anywhere  | 2028      | 51 of 59     | 0          | 2 (98, 104)           |
| remote, anywhere  | 2030      | 48 of 59     | 1 (91)     | 2 (98, 104)           |
| on site, abroad   | 2027      | 51 of 59     | 0          | 3 (98, 108, 111)      |
| on site, abroad   | 2028      | 52 of 59     | 0          | 4 (98, 104, 108, 111) |
| on site, abroad   | 2030      | 52 of 59     | 0          | 4 (98, 104, 108, 111) |

## The second round

After its measurement, half B was used to make the rules better. So a new number for half A or half B says little: the rules have seen both. The two tables above stay as they were measured. So the rules were measured again on a third set.

It has 60 new postings, 36 of them for tech work, picked at random from 744 that were read later. 42 of them come from 33 companies that are in neither half. Two separate runs of an AI system labelled them and agreed on 98.5% of the answers. The last 10 answers were settled before the rules ran. The rules were fixed first, at commit `d2871d4`, and ran once. No person checked the labels.

| Fact       | Stated | Found right | Missed | Wrong value or line | Invented |
| ---------- | ------ | ----------- | ------ | ------------------- | -------- |
| students   | 46     | 35          | 11     | 0                   | 0        |
| batch      | 6      | 5           | 1      | 0                   | 0        |
| year       | 7      | 4           | 1      | 2                   | 0        |
| degree     | 5      | 4           | 0      | 1                   | 0        |
| experience | 0      | 0           | 0      | 0                   | 0        |
| college    | 1      | 0           | 1      | 0                   | 0        |
| permit     | 10     | 5           | 5      | 0                   | 0        |
| hours      | 17     | 15          | 2      | 0                   | 0        |
| months     | 32     | 24          | 5      | 3                   | 0        |
| starts     | 17     | 15          | 1      | 1                   | 0        |
| pay        | 31     | 26          | 4      | 1                   | 0        |

| Place of the work | Graduates | Same Verdict | False take   | False cannot |
| ----------------- | --------- | ------------ | ------------ | ------------ |
| remote, anywhere  | 2027      | 51 of 60     | 2 (222, 235) | 0            |
| remote, anywhere  | 2028      | 52 of 60     | 1 (222)      | 0            |
| remote, anywhere  | 2030      | 52 of 60     | 1 (222)      | 0            |
| on site, abroad   | 2027      | 57 of 60     | 0            | 0            |
| on site, abroad   | 2028      | 57 of 60     | 0            | 0            |
| on site, abroad   | 2030      | 57 of 60     | 0            | 0            |

For the 42 postings of new companies, the Verdict is the same in 35 or 36 for remote work and in 39 or 40 for work abroad. That is the fairest number on this page.

Both wrong 'You can take it' answers have the same cause: the Reader missed a line, so there was no question to ask. One posting asks for a longer stay than the break ('Duration: 4+ months recommended'). The other wants students of 'a leading institution'.

After this measurement, the common misses of the third set were added to the rules, such as 'Enrollment in a bachelor's program' and 'This is a 4 month assignment'. The tables above stay as they were measured. The newer rules were compared with the old ones on 582 other postings, line by line, but no unseen set has measured them.

## Rules that came from one posting

Each of these patterns was written because one posting of half A needed it, or two postings with the same template. Trust them less than the others. The examples are invented.

| Rule                                                           | Example                                                  |
| -------------------------------------------------------------- | -------------------------------------------------------- |
| 'currently studying' and a subject, and 'student status'       | 'Currently studying Physics.'                            |
| 'or a current student'                                         | 'A new graduate or a current student.'                   |
| 'pursuing or graduated'                                        | 'Any degree (pursuing or graduated).'                    |
| 'opportunity for students who'                                 | 'An opportunity for students who like to build.'         |
| A class name before 'undergraduate', and a list of class names | 'A strong junior level undergraduate.'                   |
| 'requiring sponsorship are welcome' helps with the permit      | 'People requiring visa sponsorship are welcome.'         |
| 'may' in another sentence does not weaken 'U.S. Person'        | 'Must be a U.S. Person. Some teams may ask more.'        |
| A deadline for students without a permit is not a demand       | 'Without a local work permit: apply by May.'             |
| CPT and OPT students who are welcome are not a demand          | 'We welcome students on OPT.'                            |
| 'Right to work' needs a word such as 'have' or 'legal'         | 'Right To Work In Canada' gives nothing.                 |
| 'convert to full-time' is not these hours                      | 'Work full-time, with a chance to convert to full-time.' |
| 'Part-time, up to 40 hours' gives no hours                     |                                                          |
| A line with '[' or 'e.g.' gives no length                      | 'Duration: [e.g. 3 months]'                              |
| A company age above 10 years is not experience                 | 'Building on 25 years of experience.'                    |
| Pay of full-time staff is not this pay                         | 'Full-time employees get a competitive salary.'          |
| 'We pay competitively'                                         |                                                          |

This table is about half A. In the second round, more patterns came from one posting each, now of half B, such as 'pursuit of a degree' and a 'Start: 01.02.27' line.

Many other patterns were written from invented sentences, for ways of writing that half A does not have. The unit tests hold them (`tests/unit/facts.test.ts`). No real posting has proved them yet.

## What the Reader still gets wrong

All examples are invented.

- A demand in unusual words is missed: 'Only holders of a local passport may apply.' gives no work permit. Together with a line that admits students, a missed demand can give a wrong 'You can take it'.
- A wish can look like a demand: 'An ideal candidate is a junior or senior.' gives the study year.
- A year of study that stands alone is missed: 'Year of study: 3 or 4.' or 'Currently in 6th semester.'
- 'For 3rd year students' can mean now or at the start. When only the start fits, the Verdict is 'Ask first'. When the posting gives no start, the Verdict counts the study year of today.
- A story can look like a rule: 'Students in the class of 2028 built our first app.' gives the batch 2028.
- A season can disagree with the dates. With 'Summer 2027' in the title, the start is May, also when another line says 'mid June to early August' without a year.
- A month without a year gives no start: 'Our interns start in June.'
- 'A 90-day internship' gives no length.
- Only English is read.
- When two lines state the same Fact, the first one wins, also when the second one is clearer.

## Decision models

The plan was to compare 8 models on Vercel AI Gateway, each in two ways:

1. Rules first: wide patterns choose lines, the model says for each line if it states a Fact, and fixed code reads the value.
2. Model first: the model picks the line among all lines, and fixed code reads the value.

In both ways a model never writes a line. The script does both:

```
node --env-file=.env.local scripts/reader-test.ts <postings.json> <gold.json> --model <id> --way lines --budget 0.05
node --env-file=.env.local scripts/reader-test.ts <postings.json> <gold.json> --model <id> --way choice --budget 0.05
```

**Result: no model was measured.** On 1 January 2027 the gateway refused each model before it answered, with status 403: free credit needs a credit card on the account. We do not add a card for a test.

| Model                        | Answer of the gateway | Cost | Time         |
| ---------------------------- | --------------------- | ---- | ------------ |
| typesafe-ai/jev              | refused (403)         | 0    | not measured |
| google/gemini-decision-2     | refused (403)         | 0    | not measured |
| openai/gpt-6-luna-decisions  | refused (403)         | 0    | not measured |
| microsoft/decision-1.1       | refused (403)         | 0    | not measured |
| perplexity/pplx-decider-v1.3 | refused (403)         | 0    | not measured |
| liquid/d1.2                  | refused (403)         | 0    | not measured |
| langchain/raven-1            | refused (403)         | 0    | not measured |
| convaiinnovations/laya       | refused (403)         | 0    | not measured |

So the model part of the script has run only against a stand-in for the gateway, never against a real answer.

### What stays in the product

Fixed rules only. The product has no code for a model.

A model would stay only if it removed at least half of the errors that the rules leave for students, batch, year, degree and permit, added no false take, and cost less than 1 dollar a month. At 6 Refreshes a day with 30 new postings each, that is less than 0.00019 dollars for one posting. Nothing shows this for any model, so no model goes in.
