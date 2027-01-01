# Patra

Patra finds tech internships for students in India and proves, line by line, if a student can take each one. The old name of the project is Opening Radar.

## Language

### Openings

**Opening**:
One internship that a company offers now. Two texts about the same internship are one Opening.
_Avoid_: Job, listing, vacancy, result

**Posting**:
The text of one Opening in one Source. An Opening can have more than one Posting.
_Avoid_: Ad, advert, job description

**Source**:
A site, a service or an open list that lets the tool read its Postings.
_Avoid_: Portal, board, provider

**Shared List**:
All Openings that the tool read from its Sources. It is the same for every visitor and holds nothing private. The Programs and the list of companies to write to are files in the repository, not a part of it.
_Avoid_: Database, feed, cache

**Refresh**:
One new read of the Sources. It starts only when a person asks and the Shared List is too old.
_Avoid_: Sync, crawl, daily run

**Found Posting**:
A Posting that the Student brings from another place, for example from a chat group.
_Avoid_: Import, manual entry

**Program**:
A student program with its own dates and rules, for example Google Summer of Code.
_Avoid_: Scheme, event

**Prospect**:
A young company that the Student can write to, also when it offers no internship.
_Avoid_: Lead, target company

### Proof

**Fact**:
One condition that a Posting states: batch year, college, place, hours, length, pay or work permit.
_Avoid_: Requirement, field, attribute

**Proof Line**:
The exact words of a Posting that state a Fact. A Fact always has a Proof Line.
_Avoid_: Evidence, snippet, reason

**Verdict**:
The answer for one Student and one Opening: You can take it, Ask first, or You cannot take it.
_Avoid_: Score, match, rank

**Ask First**:
The Verdict when no Fact stops the Student, but the Posting does not say who may apply.
_Avoid_: Maybe, unknown, unclear

**Blocker**:
The Fact that makes the Verdict 'You cannot take it'.
_Avoid_: Mismatch, red flag

**Sign**:
A sign of a trap: something in a Posting that can cost the Student money or time, for example a fee. It keeps the exact line, except when the sign is that a line is missing.
_Avoid_: Scam, warning score

**Reader**:
The part that finds the Facts and Proof Lines in a Posting.
_Avoid_: Parser, classifier, AI

### The student

**Student**:
The person who looks for an internship. The owner of the project is one Student and has no special rights.
_Avoid_: User, candidate, admin

**Profile**:
What the Student tells the tool: batch year, free dates, hours, place, skills, projects and links.
_Avoid_: Account, resume

**Application**:
One Opening, Program or Prospect that the Student acts on, with its state and dates.
_Avoid_: Saved job, ticket

**Hook**:
One thing about a company that is true only for that company, with its link and its date. A Letter starts with it.
_Avoid_: Icebreaker, opener, insight

**Letter**:
The first message of the Student to one company: an email, a LinkedIn note, a LinkedIn message or a deck.
_Avoid_: Cold email, pitch, outreach

**Proof**:
One thing that the Student made, with a link that anyone can open.
_Avoid_: Achievement, portfolio item

**Draft Pack**:
One text block with the facts, the rules and the matching lines of the Profile. An Assistant writes the Letter or the answer from it.
_Avoid_: Prompt, AI answer, cover letter

### Private data

**Vault**:
The Profile, the Applications and the Letters of one Student. It is open only in the Student's own browser.
_Avoid_: Account, user data

**Locked Copy**:
The copy of a Vault on the server. The server cannot read it.
_Avoid_: Backup, cloud sync

**Vault Code**:
The secret that opens a Locked Copy. Only the Student has it.
_Avoid_: Password, key

**Assistant Code**:
The secret that lets one Assistant open the Locked Copy. The Student can take it back at any time.
_Avoid_: Token, API key

### Help from outside

**Assistant**:
Claude or ChatGPT, when the Student connects it to the tool.
_Avoid_: Bot, agent

**Agent**:
The TinyFish web agent, which opens pages and clicks. It costs money.
_Avoid_: Assistant, scraper

**Live Search**:
A search of the open web with the Student's own TinyFish key.
_Avoid_: Deep search, hunt

**Paid Step**:
Work of the Agent that costs the Student money. It starts only after the Student accepts the highest price.
_Avoid_: Credit, run
