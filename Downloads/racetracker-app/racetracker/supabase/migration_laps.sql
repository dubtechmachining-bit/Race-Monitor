-- Run this in Supabase SQL Editor if you already ran the earlier migrations.
-- Adds an optional laps field to sessions (some sessions are lap-based
-- instead of, or as well as, time-based). New projects: already in schema.sql.

alter table sessions add column if not exists laps int;
