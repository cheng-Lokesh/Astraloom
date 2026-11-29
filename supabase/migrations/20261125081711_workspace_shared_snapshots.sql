-- Public share links expose only these aggregate counts through the app server.
create table public.workspace_shared_snapshots (
  token_hash text primary key check (token_hash ~ '^[a-f0-9]{64}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  run_id uuid not null references public.simulations(id) on delete cascade,
  created_at timestamptz not null default now(),
  ttl_hours smallint not null check (ttl_hours in (24, 168)),
  expires_at timestamptz generated always as (
    ((created_at at time zone 'UTC') + make_interval(hours => ttl_hours)) at time zone 'UTC'
  ) stored,
  horizon text not null check (horizon in ('30_days', '90_days')),
  people integer not null check (people >= 0),
  scenarios integer not null check (scenarios between 1 and 3),
  recorded_events integer not null check (recorded_events >= 0),
  conditional_findings integer not null check (conditional_findings >= 0),
  reality_sources integer not null check (reality_sources >= 0),
  declared_assumptions integer not null check (declared_assumptions >= 0)
);

create index workspace_shared_snapshots_owner_idx on public.workspace_shared_snapshots (user_id);
create index workspace_shared_snapshots_run_idx on public.workspace_shared_snapshots (run_id);

alter table public.workspace_shared_snapshots enable row level security;
revoke all on public.workspace_shared_snapshots from public, anon, authenticated, service_role;

grant insert (
  token_hash, user_id, run_id, ttl_hours, horizon, people, scenarios, recorded_events,
  conditional_findings, reality_sources, declared_assumptions
) on public.workspace_shared_snapshots to authenticated;

grant select (expires_at) on public.workspace_shared_snapshots to authenticated;

create policy workspace_share_read_own_expiration
on public.workspace_shared_snapshots for select to authenticated
using (user_id = (select auth.uid()));

grant select (
  token_hash, expires_at, horizon, people, scenarios, recorded_events,
  conditional_findings, reality_sources, declared_assumptions
) on public.workspace_shared_snapshots to service_role;

create policy workspace_share_insert_own_completed_result
on public.workspace_shared_snapshots for insert to authenticated
with check (
  user_id = (select auth.uid())
  and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') <> 'true'
  and exists (
    select 1 from public.simulations as run
    where run.id = workspace_shared_snapshots.run_id
      and run.user_id = (select auth.uid())
      and run.status = 'completed'
      and run.execution_version = 'formal-account-sandbox-m1-v1'
      and run.safety_level in ('safe', 'normal', 'caution')
      and run.time_horizon::text = workspace_shared_snapshots.horizon
  )
);
