-- Doubters database schema. Run once in the Supabase SQL editor.
-- Only the server (service role key) touches these tables, so RLS is on with no policies.

create table if not exists pools (
  id text primary key,
  owner_token_hash text not null,
  owner_name text not null,
  resolutions jsonb not null,
  survival_pct int not null,
  predicted_quit date not null,
  roast text not null,
  tip text not null default '',
  ai boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists picks (
  id uuid primary key default gen_random_uuid(),
  pool_id text not null references pools(id) on delete cascade,
  name text not null,
  pick_date date not null,
  hidden boolean not null default false,
  reports int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists picks_pool_idx on picks(pool_id);

create table if not exists checkins (
  pool_id text not null references pools(id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (pool_id, day)
);

create table if not exists events (
  id bigserial primary key,
  pool_id text,
  type text not null,
  created_at timestamptz not null default now()
);

alter table pools enable row level security;
alter table picks enable row level security;
alter table checkins enable row level security;
alter table events enable row level security;
