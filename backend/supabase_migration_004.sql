-- S-TAXI — migration 004
-- Adds separate Customer & Driver User ID + Password credentials table.

create table if not exists user_credentials (
  user_id text primary key,              -- e.g. cust_ragul, drv_muthu
  profile_id text not null unique references profiles(id) on delete cascade,
  role text not null check (role in ('passenger', 'driver')),
  password_hash text not null,           -- pbkdf2_sha256 salt$hex
  created_at timestamptz not null default now()
);
alter table user_credentials enable row level security;

create index if not exists idx_user_credentials_role on user_credentials(role);
