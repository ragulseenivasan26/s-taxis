-- S-TAXI — migration 002
-- Run this in the Supabase SQL editor against your EXISTING project
-- (the one supabase_schema.sql already set up). This only adds what's new
-- for the wireframe-matching rebuild — it doesn't touch existing data.

-- New table: email-OTP codes (hashed, never stored in plain text).
create table if not exists email_otps (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  created_at timestamptz not null default now()
);
alter table email_otps enable row level security;
-- Backend only ever talks to this table via the service-role key, so no
-- public policy is needed.

-- New columns on bookings: payment method, paid amount, cancellation
-- reason, and the mock driver fields (stand-in until real driver
-- assignment exists — see bookings.py's /mock-complete endpoint).
alter table bookings add column if not exists payment_method text not null default 'cash'
  check (payment_method in ('cash', 'upi'));
alter table bookings add column if not exists paid_amount numeric;
alter table bookings add column if not exists cancellation_reason text;
alter table bookings add column if not exists mock_driver_name text;
alter table bookings add column if not exists mock_driver_phone text;
alter table bookings add column if not exists mock_vehicle_number text;
