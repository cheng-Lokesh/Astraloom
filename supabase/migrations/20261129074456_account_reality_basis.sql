create table public.account_reality_basis (
  seed_id uuid primary key,
  user_id uuid not null references auth.users on delete cascade,
  snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=100000),
  created_at timestamptz not null default clock_timestamp(),
  foreign key(seed_id,user_id) references public.seed_contexts(id,user_id) on delete cascade
);
alter table public.account_reality_basis enable row level security;
revoke all on public.account_reality_basis from public,anon,authenticated,service_role;
grant select on public.account_reality_basis to authenticated,service_role;
grant insert(seed_id,user_id,snapshot) on public.account_reality_basis to service_role;
create policy basis_owner_read on public.account_reality_basis for select to authenticated using(user_id=(select auth.uid()));
