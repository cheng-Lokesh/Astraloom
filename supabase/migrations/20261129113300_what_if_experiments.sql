create table public.what_if_experiments (
  id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  run_id uuid not null,
  variable_key text not null check (variable_key ~ '^(pressure|external-variable)-[1-9][0-9]*$'),
  summary jsonb not null check (jsonb_typeof(summary) = 'object' and octet_length(summary::text) <= 16000),
  created_at timestamptz not null default clock_timestamp(),
  primary key (user_id,id),
  foreign key (run_id,user_id) references public.simulations(id,user_id) on delete cascade
);
create index what_if_run_history on public.what_if_experiments(user_id,run_id,created_at desc,id desc);
alter table public.what_if_experiments enable row level security;
revoke all on public.what_if_experiments from public,anon,authenticated,service_role;
grant select on public.what_if_experiments to authenticated,service_role;
grant insert(id,user_id,run_id,variable_key,summary) on public.what_if_experiments to service_role;
create policy what_if_owner_read on public.what_if_experiments for select to authenticated using (user_id = (select auth.uid()));
