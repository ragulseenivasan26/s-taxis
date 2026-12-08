-- S-TAXI — full Supabase schema (includes migrations 002 and 003)
-- Run this in the Supabase SQL editor (or via `supabase db push`) on a fresh project.

create table if not exists profiles (
  id text primary key,                 -- Firebase UID
  full_name text not null,
  phone_number text not null,
  email text,
  role text not null check (role in ('passenger', 'driver')),
  created_at timestamptz not null default now()
);

create table if not exists vehicles (
  id uuid primary key default gen_random_uuid(),
  driver_id text not null references profiles(id),
  registration_number text not null unique,
  vehicle_type text not null check (vehicle_type in ('sedan', 'suv')),
  make text not null,
  model text not null,
  color text not null,
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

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

create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  passenger_id text not null references profiles(id),
  driver_id text references profiles(id),
  vehicle_id uuid references vehicles(id),
  status text not null default 'requested',
  pickup_lat double precision not null,
  pickup_lng double precision not null,
  pickup_address text not null,
  destination_lat double precision,
  destination_lng double precision,
  destination_address text,
  vehicle_type text not null check (vehicle_type in ('sedan', 'suv')),
  trip_type text not null default 'one_way' check (trip_type in ('one_way', 'round_trip', 'rental')),
  ac boolean not null default false,
  rental_package text,
  estimated_fare numeric,
  payment_method text not null default 'cash' check (payment_method in ('cash', 'upi')),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'utr_submitted', 'verified', 'cash_collected', 'failed')),
  upi_reference text,
  paid_amount numeric,
  ride_otp text,
  cancellation_reason text,
  mock_driver_name text,
  mock_driver_phone text,
  mock_vehicle_number text,
  accepted_at timestamptz,
  arrived_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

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

create table if not exists email_otps (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists driver_locations (
  driver_id text primary key references profiles(id),
  lat double precision not null,
  lng double precision not null,
  updated_at timestamptz not null default now()
);

create table if not exists user_credentials (
  user_id text primary key,
  profile_id text not null unique references profiles(id) on delete cascade,
  role text not null check (role in ('passenger', 'driver')),
  password_hash text not null,
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;
alter table vehicles enable row level security;
alter table driver_profiles enable row level security;
alter table bookings enable row level security;
alter table ratings enable row level security;
alter table payment_transactions enable row level security;
alter table email_otps enable row level security;
alter table driver_locations enable row level security;
alter table user_credentials enable row level security;

create policy "profiles_self_read" on profiles for select using (true);
create policy "vehicles_owner_read" on vehicles for select using (true);
