-- Run this in Supabase SQL Editor if you already ran the original schema.sql
-- and just need to add the new Setup Sheet feature. (If you're setting up
-- a brand new project from scratch, just run the full schema.sql instead —
-- it already includes this.)

create table if not exists setup_sheets (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references sessions(id) on delete cascade not null,
  car_id uuid references cars(id) on delete cascade not null,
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
  notes text,
  updated_at timestamptz default now(),
  unique (session_id, car_id)
);

alter table setup_sheets enable row level security;

create policy "Authenticated users can read setup sheets"
  on setup_sheets for select to authenticated using (true);

create policy "Admin/engineering can write setup sheets"
  on setup_sheets for all to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and role in ('admin','engineering')))
  with check (exists (select 1 from profiles where id = auth.uid() and role in ('admin','engineering')));

alter publication supabase_realtime add table setup_sheets;
