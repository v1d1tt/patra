-- The connections of Assistants (docs/adr/0004). No row here opens a Vault on its own: each
-- token row holds the Vault Code locked with a key that only the token gives, and the server
-- holds a token only while a request brings it.
create table connections (
  id uuid primary key default gen_random_uuid(),
  -- A Locked Copy that is deleted ends all its connections.
  vault bytea not null references vaults(id) on delete cascade,
  -- The client_id: the address of the metadata document of the client.
  client text not null,
  name text not null,
  created_at timestamptz not null default now(),
  used_at timestamptz not null default now()
);
create index connections_vault on connections (vault);

create table tokens (
  -- The lookup id of the code or token. The code or token itself is never saved.
  id bytea primary key,
  connection uuid not null references connections(id) on delete cascade,
  kind text not null check (kind in ('code', 'access', 'refresh')),
  -- The Vault Code, locked with the key of this code or token.
  locked bytea not null,
  -- Only for a code: what the exchange must match.
  challenge text,
  redirect_uri text,
  expires_at timestamptz not null,
  -- Only for a refresh token: the time of its first use.
  used_at timestamptz
);
create index tokens_connection on tokens (connection);
