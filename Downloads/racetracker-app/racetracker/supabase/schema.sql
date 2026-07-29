-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to re-run individual CREATE POLICY statements if you tweak them later
-- (drop the old one first, Postgres won't let you have two with the same name).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------
-- PROFILES — one row per person, holds their role. Row id matches
-- the Supabase Auth user id, so it's created after someone signs in.
-- ---------------------------------------------------------------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  role text check (role in ('admin', 'engineering', 'car')),
  created_at timestamptz default now()
);

alter table profiles enable row level security;

create policy "Users can view all profiles"
  on profiles for select
  to authenticated
  using (true);

create policy "Users can insert their own profile"
  on profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on profiles for update
  to authenticated
  using (auth.uid() = id);

-- ---------------------------------------------------------------
-- WEEKENDS
-- ---------------------------------------------------------------
create table if not exists weekends (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  track text not null,
  start_date date not null,
  end_date date,
  created_at timestamptz default now()
);

alter table weekends enable row level security;

create policy "Authenticated users can read weekends"
  on weekends for select to authenticated using (true);

create policy "Admins can manage weekends"
  on weekends for all to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and role = 'admin'))
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'admin'));

-- ---------------------------------------------------------------
-- CARS — each car has a name and a colour used to tint its prep
-- zone on the Car Prep page. Managed from within the app (Admin).
-- ---------------------------------------------------------------
create table if not exists cars (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color text not null default '#E10600', -- hex colour, e.g. "#E10600"
  created_at timestamptz default now()
);

alter table cars enable row level security;

create policy "Authenticated users can read cars"
  on cars for select to authenticated using (true);

create policy "Admins can manage cars"
  on cars for all to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and role = 'admin'))
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'admin'));

-- ---------------------------------------------------------------
-- SESSIONS
-- car_ids: which car(s) this session applies to. Empty array means
-- "all cars" (so old rows / default sessions don't need every car
-- ticked). Left-to-right zone order on the Car Prep page follows
-- the order cars were added — reorder by re-adding if you want a
-- different left/middle/right layout.
--
-- prep is now keyed by car id, one prep checklist per car:
--   { "<carId>": {"tyrePressure":false,...}, "<carId2>": {...} }
--
-- Note: write access here is intentionally broad (any signed-in role
-- with admin/engineering/car can update a session) because prep
-- checkboxes (car), environmental data (engineering) and scheduling
-- (admin) all touch this one table. If you want to lock specific
-- columns to specific roles, the clean way is a Postgres function
-- (RPC) per action instead of a direct table update — ask me and
-- I'll add that layer.
-- ---------------------------------------------------------------
create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  weekend_id uuid references weekends(id) on delete cascade,
  type text not null,
  label text,
  start_time timestamptz not null,
  duration_min int default 30,
  laps int,
  track_temp numeric,
  air_temp numeric,
  weather text,
  wind_speed numeric,
  wind_dir text,
  humidity numeric,
  pressure numeric,
  notes text,
  car_ids uuid[] not null default '{}',
  prep jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

alter table sessions enable row level security;

create policy "Authenticated users can read sessions"
  on sessions for select to authenticated using (true);

create policy "Admins can insert/delete sessions"
  on sessions for insert to authenticated
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'admin'));

create policy "Admins can delete sessions"
  on sessions for delete to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and role = 'admin'));

create policy "Any assigned role can update sessions"
  on sessions for update to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and role in ('admin','engineering','car')));

-- ---------------------------------------------------------------
-- ENGINEERING NOTES
-- ---------------------------------------------------------------
create table if not exists engineering_notes (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references sessions(id) on delete cascade,
  text text not null,
  created_by uuid references profiles(id),
  created_at timestamptz default now(),
  resolved_at timestamptz
);

alter table engineering_notes enable row level security;

create policy "Authenticated users can read notes"
  on engineering_notes for select to authenticated using (true);

create policy "Admin/engineering can write notes"
  on engineering_notes for insert to authenticated
  with check (exists (select 1 from profiles where id = auth.uid() and role in ('admin','engineering')));

create policy "Admin/engineering can delete notes"
  on engineering_notes for delete to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and role in ('admin','engineering')));

create policy "Car/admin can resolve notes"
  on engineering_notes for update to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and role in ('admin','car')));

-- ---------------------------------------------------------------
-- SENSOR READINGS — written directly by the trackside Arduino/GSM
-- station over the Supabase REST API using the public anon key.
-- Anon can ONLY insert here — RLS denies it everywhere else by
-- default, so this is the one narrow door the hardware gets.
-- ---------------------------------------------------------------
create table if not exists sensor_readings (
  id bigint generated always as identity primary key,
  recorded_at timestamptz default now(),
  track_temp numeric,
  air_temp numeric,
  humidity numeric,
  pressure numeric,
  wind_speed numeric,
  wind_dir numeric
);

alter table sensor_readings enable row level security;

create policy "Authenticated users can read sensor readings"
  on sensor_readings for select to authenticated using (true);

create policy "Anyone (incl. the weather station) can insert readings"
  on sensor_readings for insert to anon, authenticated
  with check (true);

-- ---------------------------------------------------------------
-- SETUP SHEETS
-- One row per (session, car, pitstop) — a car can have several
-- pitstops in one practice session, each with its own snapshot of
-- the mechanical setup and a note describing what changed. tyre
-- pressures always start blank on a new pitstop (see app logic);
-- everything else carries forward from the previous pitstop.
-- Weather/track conditions live on the `sessions` row already
-- (track_temp, air_temp, humidity, pressure, wind_speed, wind_dir)
-- since those apply to the session as a whole, not per car; the
-- Setup Sheet page just displays them alongside this mechanical data
-- and can pull the latest values straight from `sensor_readings`.
-- ---------------------------------------------------------------
create table if not exists setup_sheets (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references sessions(id) on delete cascade not null,
  car_id uuid references cars(id) on delete cascade not null,
  pitstop_number int not null default 1,
  driver text,
  tyres_cold jsonb default '{"lf":null,"rf":null,"lr":null,"rr":null}'::jsonb,
  tyres_hot jsonb default '{"lf":null,"rf":null,"lr":null,"rr":null}'::jsonb,
  front_bump numeric,
  front_rebound numeric,
  rear_bump numeric,
  rear_rebound numeric,
  front_shock_mm numeric,
  front_camber_mm numeric,
  front_toe text,
  front_droop_static_mm numeric,
  front_ride_height_mm numeric,
  rear_spring_mm numeric,
  rear_spring_lbin numeric,
  rear_roll_spring_colour text,
  rear_roll_shims_mm numeric,
  rear_camber_mm numeric,
  rear_toe text,
  rear_ride_height_mm numeric,
  laps_completed int,
  fastest_time text,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (session_id, car_id, pitstop_number)
);

alter table setup_sheets enable row level security;

create policy "Authenticated users can read setup sheets"
  on setup_sheets for select to authenticated using (true);

create policy "Admin/engineering can write setup sheets"
  on setup_sheets for all to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and role in ('admin','engineering')))
  with check (exists (select 1 from profiles where id = auth.uid() and role in ('admin','engineering')));

-- ---------------------------------------------------------------
-- Narrow exception: the Car account can log HOT TYRE PRESSURES only,
-- without getting broader write access to the setup sheet (camber,
-- toe, springs, etc. stay Admin/Engineering-only via the policy
-- above). Row Level Security can't restrict a single column through
-- a normal policy, so this uses a SECURITY DEFINER function that
-- only ever touches the tyres_hot field — nothing else is writable
-- through it, no matter what a client sends. `search_path` is
-- pinned to guard against a well-known SECURITY DEFINER hijack risk.
-- ---------------------------------------------------------------
create or replace function set_hot_tyre_pressure(p_session_id uuid, p_car_id uuid, p_tyres_hot jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pitstop int;
begin
  if not exists (
    select 1 from profiles
    where id = auth.uid() and role in ('admin', 'engineering', 'car')
  ) then
    raise exception 'not authorized';
  end if;

  -- always targets whichever pitstop is most recent for this car/session;
  -- if none exists yet, creates pitstop 1.
  select max(pitstop_number) into v_pitstop
  from setup_sheets where session_id = p_session_id and car_id = p_car_id;

  if v_pitstop is null then
    insert into setup_sheets (session_id, car_id, pitstop_number, tyres_hot, updated_at)
    values (p_session_id, p_car_id, 1, p_tyres_hot, now());
  else
    update setup_sheets
    set tyres_hot = p_tyres_hot, updated_at = now()
    where session_id = p_session_id and car_id = p_car_id and pitstop_number = v_pitstop;
  end if;
end;
$$;

grant execute on function set_hot_tyre_pressure(uuid, uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------
-- TYRES + TYRE LOGS
-- `tyres` holds current state (one row per physical tyre, identified
-- by its scanned barcode). `tyre_logs` is the full history — every
-- time a tyre is registered, fitted, or rotated to a different
-- corner, a row goes here. "Life" is just the count of log entries
-- for a tyre (or however you want to read it in the UI) rather than
-- a separate counter column, so the full history is always the
-- source of truth.
-- ---------------------------------------------------------------
create table if not exists tyres (
  id uuid primary key default gen_random_uuid(),
  barcode text unique not null,
  car_id uuid references cars(id) on delete set null,
  corner text check (corner in ('lf','rf','lr','rr')),
  set_label text,
  status text not null default 'active' check (status in ('active','retired')),
  created_at timestamptz default now()
);

create table if not exists tyre_logs (
  id uuid primary key default gen_random_uuid(),
  tyre_id uuid references tyres(id) on delete cascade not null,
  event_type text not null check (event_type in ('registered', 'fitted', 'rotated', 'retired')),
  corner text check (corner in ('lf','rf','lr','rr')),
  session_id uuid references sessions(id) on delete set null,
  notes text,
  created_at timestamptz default now()
);

alter table tyres enable row level security;
alter table tyre_logs enable row level security;

create policy "Authenticated users can read tyres"
  on tyres for select to authenticated using (true);

-- Broad write access on purpose — tyres get physically handled and
-- scanned by whoever's trackside (Admin, Engineering, or Car), same
-- reasoning as the sessions table's write policy elsewhere in this file.
create policy "Any assigned role can manage tyres"
  on tyres for all to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and role in ('admin','engineering','car')))
  with check (exists (select 1 from profiles where id = auth.uid() and role in ('admin','engineering','car')));

create policy "Authenticated users can read tyre logs"
  on tyre_logs for select to authenticated using (true);

create policy "Any assigned role can write tyre logs"
  on tyre_logs for insert to authenticated
  with check (exists (select 1 from profiles where id = auth.uid() and role in ('admin','engineering','car')));

-- ---------------------------------------------------------------
-- REALTIME
-- Supabase enables realtime per-table. Run these so the app's live
-- sync (see subscribeToChanges in src/lib/queries.js) actually fires.
-- ---------------------------------------------------------------
alter publication supabase_realtime add table weekends;
alter publication supabase_realtime add table sessions;
alter publication supabase_realtime add table engineering_notes;
alter publication supabase_realtime add table sensor_readings;
alter publication supabase_realtime add table cars;
alter publication supabase_realtime add table setup_sheets;
alter publication supabase_realtime add table tyres;
alter publication supabase_realtime add table tyre_logs;
