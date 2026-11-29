-- Local Supabase grants table-wide privileges when a public table is created.
-- Reservation writers explicitly need only these three update columns.
revoke all privileges on table public.generation_jobs from anon, public;
revoke update on table public.generation_jobs from authenticated;
grant update(status, simulation_id, formal_terminal_receipt) on public.generation_jobs to authenticated;
