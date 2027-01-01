-- Locked Copies. The server cannot open them: the browser locks each one with a key that
-- never leaves it.
create table vaults (
  -- SHA-256 of the lookup id. The lookup id itself is never saved.
  id bytea primary key,
  bytes bytea not null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  written_at timestamptz not null default now(),
  -- The last read or write. A copy that nobody used for 18 months is deleted.
  used_at timestamptz not null default now()
);

-- How many new copies each day got. One row is locked for each new copy, so that the daily
-- limit holds also when many callers ask at the same time.
create table vault_days (
  day date primary key,
  made integer not null
);
