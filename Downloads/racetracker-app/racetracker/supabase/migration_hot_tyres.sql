-- Run this in Supabase SQL Editor if you already ran schema.sql and
-- migration_setup_sheets.sql. This adds the narrow exception that lets
-- the Car account log hot tyre pressures without any other setup sheet
-- access — see the comment in schema.sql for why this needs a function
-- instead of a normal RLS policy.

create or replace function set_hot_tyre_pressure(p_session_id uuid, p_car_id uuid, p_tyres_hot jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from profiles
    where id = auth.uid() and role in ('admin', 'engineering', 'car')
  ) then
    raise exception 'not authorized';
  end if;

  insert into setup_sheets (session_id, car_id, tyres_hot, updated_at)
  values (p_session_id, p_car_id, p_tyres_hot, now())
  on conflict (session_id, car_id)
  do update set tyres_hot = excluded.tyres_hot, updated_at = excluded.updated_at;
end;
$$;

grant execute on function set_hot_tyre_pressure(uuid, uuid, jsonb) to authenticated;
