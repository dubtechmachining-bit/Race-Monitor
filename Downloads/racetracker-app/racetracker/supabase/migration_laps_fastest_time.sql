-- Run this in Supabase SQL Editor if you already ran the earlier migrations.
-- New projects: already included in schema.sql.

alter table setup_sheets add column if not exists laps_completed int;
alter table setup_sheets add column if not exists fastest_time text;
