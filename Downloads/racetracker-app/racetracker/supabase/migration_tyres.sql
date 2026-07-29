-- Run this in Supabase SQL Editor if you already ran the earlier migrations.
-- New projects: already included in schema.sql.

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

create policy "Any assigned role can manage tyres"
  on tyres for all to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and role in ('admin','engineering','car')))
  with check (exists (select 1 from profiles where id = auth.uid() and role in ('admin','engineering','car')));

create policy "Authenticated users can read tyre logs"
  on tyre_logs for select to authenticated using (true);

create policy "Any assigned role can write tyre logs"
  on tyre_logs for insert to authenticated
  with check (exists (select 1 from profiles where id = auth.uid() and role in ('admin','engineering','car')));

alter publication supabase_realtime add table tyres;
alter publication supabase_realtime add table tyre_logs;
