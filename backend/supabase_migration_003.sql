-- S-TAXI — migration 003
-- Adds driver-side workflow, booking history enrichment, customer ratings,
-- and UPI/cash payment verification tables & columns.

-- 1. Driver status & stats
create table if not exists driver_profiles (
  driver_id text primary key references profiles(id),
  availability text not null default 'offline'
    check (availability in ('offline', 'online', 'on_trip')),
  active_vehicle_id uuid references vehicles(id),
  license_number text,
  license_expiry text,
  is_verified boolean not null default false,
  avg_rating numeric(3, 2) not null default 5.00,
  total_ratings int not null default 0,
  total_trips int not null default 0,
  updated_at timestamptz not null default now()
);
alter table driver_profiles enable row level security;

-- 2. Extend bookings for trip options, driver assignment, OTP & payment verification
alter table bookings alter column destination_lat drop not null;
alter table bookings alter column destination_lng drop not null;
alter table bookings alter column destination_address drop not null;

alter table bookings add column if not exists vehicle_id uuid references vehicles(id);
alter table bookings add column if not exists trip_type text not null default 'one_way'
  check (trip_type in ('one_way', 'round_trip', 'rental'));
alter table bookings add column if not exists ac boolean not null default false;
alter table bookings add column if not exists rental_package text;
alter table bookings add column if not exists payment_status text not null default 'pending'
  check (payment_status in ('pending', 'utr_submitted', 'verified', 'cash_collected', 'failed'));
alter table bookings add column if not exists upi_reference text;
alter table bookings add column if not exists ride_otp text;
alter table bookings add column if not exists accepted_at timestamptz;
alter table bookings add column if not exists arrived_at timestamptz;
alter table bookings add column if not exists started_at timestamptz;
alter table bookings add column if not exists completed_at timestamptz;

-- 3. Customer ratings & reviews
create table if not exists ratings (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references bookings(id) on delete cascade,
  passenger_id text not null references profiles(id),
  driver_id text not null references profiles(id),
  rating int not null check (rating between 1 and 5),
  tags text[] not null default '{}',
  comment text,
  created_at timestamptz not null default now()
);
alter table ratings enable row level security;

-- 4. Payment verification ledger
create table if not exists payment_transactions (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  passenger_id text not null references profiles(id),
  method text not null check (method in ('cash', 'upi')),
  amount numeric not null,
  status text not null default 'pending'
    check (status in ('pending', 'utr_submitted', 'verified', 'cash_collected', 'failed')),
  upi_vpa text,
  upi_intent_uri text,
  utr_number text,
  gateway_ref text,
  verified_by text references profiles(id),
  verified_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);
alter table payment_transactions enable row level security;

create index if not exists idx_bookings_passenger_created on bookings(passenger_id, created_at desc);
create index if not exists idx_bookings_driver_created on bookings(driver_id, created_at desc);
create index if not exists idx_bookings_status on bookings(status);
create index if not exists idx_ratings_driver on ratings(driver_id, created_at desc);
create index if not exists idx_payment_tx_booking on payment_transactions(booking_id, created_at desc);
