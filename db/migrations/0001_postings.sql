create table postings (
  id text primary key,
  source text not null,
  title text not null,
  company text not null,
  company_url text,
  url text not null,
  work text[] not null,
  -- The words of the posting, line by line. The site shows only the lines that prove a fact.
  lines text[] not null,
  facts jsonb not null,
  posted_on date,
  closes_on date,
  first_seen timestamptz not null,
  last_seen timestamptz not null,
  -- Set when a good read of the source no longer holds the posting.
  gone_at timestamptz
);
create index postings_open on postings (source) where gone_at is null;

create table refreshes (
  source text primary key,
  -- Empty after the end of the read, good or bad. An old value means that the server died.
  reading_since timestamptz,
  tried_at timestamptz not null,
  read_at timestamptz,
  error text
);
