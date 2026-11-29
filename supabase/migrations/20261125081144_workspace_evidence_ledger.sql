create table public.workspace_evidence (
  user_id uuid not null,
  run_id uuid not null,
  id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  content text not null check (char_length(btrim(content)) between 1 and 1500),
  status text not null default 'unverified'
    check (status in ('unverified', 'verified', 'debunked')),
  revision integer not null default 0 check (revision >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (run_id, user_id) references public.simulations(id, user_id) on delete cascade
);

create index workspace_evidence_ledger_idx
  on public.workspace_evidence (user_id, run_id, created_at desc, id desc);

alter table public.workspace_evidence enable row level security;
revoke all on table public.workspace_evidence from public, anon, authenticated;
grant select on table public.workspace_evidence to authenticated;
grant insert (user_id, run_id, id, title, content) on table public.workspace_evidence to authenticated;
grant update (status, revision) on table public.workspace_evidence to authenticated;

create policy workspace_evidence_owner_read
  on public.workspace_evidence for select to authenticated
  using ((select auth.uid()) = user_id and not coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false));

create policy workspace_evidence_owner_create
  on public.workspace_evidence for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and not coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false)
    and exists (
      select 1 from public.simulations as runs
      where runs.id = workspace_evidence.run_id and runs.user_id = (select auth.uid())
        and runs.status = 'completed' and runs.execution_version = 'formal-account-sandbox-m1-v1'
    )
  );

create policy workspace_evidence_owner_update
  on public.workspace_evidence for update to authenticated
  using ((select auth.uid()) = user_id and not coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false))
  with check ((select auth.uid()) = user_id and not coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false));
