begin;
create table public.natural_simulation_runs (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade,
  question text not null,
  created_at timestamptz not null default clock_timestamp(),
  snapshot jsonb not null check (snapshot->>'version'='natural-v1' and octet_length(snapshot::text) <= 1000000),
  foreign key(id,user_id) references public.seed_contexts(id,user_id) on delete cascade
);
create index natural_simulation_runs_owner_time on public.natural_simulation_runs(user_id,created_at desc,id desc);
alter table public.natural_simulation_runs enable row level security;
revoke all on public.natural_simulation_runs from public,anon,authenticated,service_role;
grant select on public.natural_simulation_runs to authenticated,service_role;
grant insert(id,user_id,question,snapshot) on public.natural_simulation_runs to service_role;
create policy natural_runs_owner_read on public.natural_simulation_runs for select to authenticated using(user_id=(select auth.uid()));
alter table public.natural_simulation_runs add unique(id,user_id);
create table public.natural_run_observations (
  id uuid primary key,
  run_id uuid not null,
  user_id uuid not null,
  lane integer not null check(lane between 0 and 2),
  event_number integer not null check(event_number between 1 and 20),
  note text not null check(length(trim(note)) between 1 and 1000),
  created_at timestamptz not null default clock_timestamp(),
  foreign key(run_id,user_id) references public.natural_simulation_runs(id,user_id) on delete cascade
);
create index natural_run_observations_recent on public.natural_run_observations(user_id,run_id,created_at desc);
alter table public.natural_run_observations enable row level security;
revoke all on public.natural_run_observations from public,anon,authenticated,service_role;
grant select on public.natural_run_observations to authenticated,service_role;
grant insert(id,user_id,run_id,lane,event_number,note) on public.natural_run_observations to service_role;
create policy natural_observations_owner_read on public.natural_run_observations for select to authenticated using(user_id=(select auth.uid()));
commit;
