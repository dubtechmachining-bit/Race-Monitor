-- Run this in Supabase SQL Editor if you already ran the earlier migrations.
-- Adds pitstop support to setup_sheets (a car can now have several pitstop
-- snapshots within one session, not just one sheet per session) and updates
-- set_hot_tyre_pressure() to match. New projects: already in schema.sql.

alter table setup_sheets add column if not exists pitstop_number int not null default 1;
alter table setup_sheets add column if not exists created_at timestamptz default now();

-- Drop the old one-sheet-per-car-per-session constraint and replace it with
-- one that allows multiple pitstops per car per session.
alter table setup_sheets drop constraint if exists setup_sheets_session_id_car_id_key;
alter table setup_sheets add constraint setup_sheets_session_car_pitstop_key unique (session_id, car_id, pitstop_number);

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
