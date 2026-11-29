begin;
alter table public.seed_contexts drop constraint seed_contexts_phase2_submitted_contract;
alter table public.seed_contexts add constraint seed_contexts_phase2_submitted_contract check (
  status <> 'submitted' or (
    ((simulation_track = 'crossroad' and time_horizon in ('30_days','90_days') and scenario_type = 'career_decision')
      or (simulation_track = 'life_climate' and time_horizon in ('1_year','3_years','5_years') and scenario_type = 'life_structure'))
    and length(trace_id)>0 and trace_id is not null and submission_key is not null and length(payload_hash)=64
    and payload_hash is not null and consent_event_id is not null and submitted_at is not null and frozen_at is not null
  )
);
create policy climate_initial_seed on public.seed_contexts for insert to authenticated with check (
  (select auth.uid())=user_id and simulation_track='life_climate' and scenario_type='life_structure'
  and status='submitted' and exists(select 1 from public.consent_events c where c.id=consent_event_id and c.user_id=(select auth.uid())
    and c.source='life_climate_setup' and c.status='active'));
create policy climate_initial_consent on public.consent_events for insert to authenticated with check (
  (select auth.uid())=user_id and consent_type='seed_context_submission' and status='active' and source='life_climate_setup');

create function public.initialize_life_climate(p_key uuid, p_baseline text, p_domains jsonb, p_consent boolean)
returns uuid language plpgsql security invoker set search_path=public,extensions as $$
declare
  owner uuid:=auth.uid(); saved_id uuid; saved_hash text; fingerprint text; consent_id uuid; accepted timestamptz;
begin
  if owner is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'unauthenticated'; end if;
  if p_consent is distinct from true or p_key is null or p_baseline is null or length(btrim(p_baseline)) not between 1 and 240
    or public.is_valid_reality_profile_life_model_domains(p_domains) is distinct from true then raise exception 'invalid_climate_setup'; end if;
  fingerprint:=encode(digest(jsonb_build_array('life_climate_setup',p_baseline,p_domains)::text,'sha256'),'hex');
  perform pg_advisory_xact_lock(hashtextextended('seed-context-submission:'||owner::text,0));
  select id,payload_hash into saved_id,saved_hash from public.seed_contexts where user_id=owner and submission_key=p_key;
  if found then
    if saved_hash is distinct from fingerprint then raise exception 'idempotency_conflict'; end if;
    return saved_id;
  end if;
  if exists(select 1 from public.seed_contexts where user_id=owner and status='submitted') then raise exception 'existing_situation'; end if;
  accepted:=clock_timestamp();
  insert into public.consent_events(user_id,consent_type,status,source,metadata) values
    (owner,'seed_context_submission','active','life_climate_setup',jsonb_build_object('submission_key',p_key)) returning id into consent_id;
  insert into public.seed_contexts(user_id,version,simulation_track,scenario_type,user_question,time_horizon,tick_granularity,raw_context,
    status,trace_id,submission_key,payload_hash,submitted_at,frozen_at,consent_event_id) values
    (owner,'life-climate-setup-v1','life_climate','life_structure','','1_year','quarterly',btrim(p_baseline),
    'submitted',gen_random_uuid()::text,p_key,fingerprint,accepted,accepted,consent_id) returning id into saved_id;
  insert into public.reality_profiles(user_id,seed_context_id,revision,life_climate_value,life_climate_classification,life_climate_evidence_summary,
    resources_classification,resources_evidence_summary,constraints_classification,constraints_evidence_summary,life_model_domains)
    values(owner,saved_id,1,p_baseline,'fact','本人提供的当前情况','unknown','明确未知','unknown','明确未知',p_domains);
  return saved_id;
end $$;
revoke all on function public.initialize_life_climate(uuid,text,jsonb,boolean) from public,anon;
grant execute on function public.initialize_life_climate(uuid,text,jsonb,boolean) to authenticated;

-- Extend both existing checked writers while preserving their evidence, ownership, revision and replay rules.
do $migration$
declare writer regprocedure; original text; revised text;
begin
  foreach writer in array array['public.persist_life_climate_run_b1(uuid,uuid,integer,uuid,jsonb,jsonb,text)'::regprocedure,
    'public.persist_life_climate_run_b2(uuid,uuid,integer,uuid,jsonb,jsonb,text)'::regprocedure] loop
    original:=pg_get_functiondef(writer);
    revised:=replace(original,'seed.simulation_track = ''crossroad''','seed.simulation_track in (''crossroad'',''life_climate'')');
    if revised=original then raise exception 'Unexpected life climate writer'; end if;
    execute revised;
  end loop;
end $migration$;
commit;
