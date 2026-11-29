begin;

create extension if not exists pgtap with schema extensions;
select plan(98);

select has_column('public', 'simulations', 'graph_snapshot_id', 'canonical Run binds a locked Graph');
select has_column('public', 'simulations', 'agent_snapshot_id', 'canonical Run binds the immutable Agent snapshot');
select has_column('public', 'simulations', 'input_snapshot', 'canonical Run freezes its input');
select has_column('public', 'simulations', 'deterministic_seed', 'canonical Run records its deterministic seed');
select has_column('public', 'simulations', 'execution_version', 'canonical Run records execution version');
select has_column('public', 'simulations', 'engine_version', 'canonical Run records engine version');
select has_column('public', 'simulations', 'result_bundle', 'canonical Run stores its immutable result bundle');
select has_column('public', 'simulations', 'completed_at', 'canonical Run records completion time');
select has_column('public', 'simulation_ticks', 'branch_id', 'ticks retain trajectory branch identity');
select has_column('public', 'event_logs', 'event_payload', 'Events retain the canonical V2 event payload');
select has_column('public', 'claims', 'claim_payload', 'Claims retain the canonical V2 claim payload');
select has_column('public', 'reports', 'report_payload', 'Reports retain the canonical V2 report payload');
select has_table('public', 'simulation_run_idempotency_receipts', 'owner-scoped Run receipts exist');
select has_function('public', 'persist_account_sandbox_run_m1', array['uuid','uuid','uuid','integer','jsonb'], 'one atomic formal Run persistence RPC exists');
select ok(not (select prosecdef from pg_proc where oid = to_regprocedure('public.persist_account_sandbox_run_m1(uuid,uuid,uuid,integer,jsonb)')), 'formal Run persistence RPC is SECURITY INVOKER');
select function_privs_are('public', 'persist_account_sandbox_run_m1', array['uuid','uuid','uuid','integer','jsonb'], 'anon', array[]::text[], 'anonymous cannot execute the formal writer');
select function_privs_are('public', 'persist_account_sandbox_run_m1', array['uuid','uuid','uuid','integer','jsonb'], 'authenticated', array['EXECUTE'], 'authenticated owners execute only the validated formal Run writer');
select function_privs_are('public', 'persist_account_sandbox_run_m1', array['uuid','uuid','uuid','integer','jsonb'], 'service_role', array[]::text[], 'service-role cannot substitute for a caller owner session');
select ok(coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.simulations')), false), 'Run RLS remains enabled');
select ok(not has_table_privilege('authenticated', 'public.simulations', 'insert'), 'browser has no table-wide Run insert grant');
select ok(not has_table_privilege('authenticated', 'public.event_logs', 'insert'), 'browser has no table-wide Event insert grant');
select ok(not has_table_privilege('authenticated', 'public.claims', 'insert'), 'browser has no table-wide Claim insert grant');
select ok(exists (select 1 from pg_trigger where tgrelid = to_regclass('public.simulations') and tgname = 'simulations_m1_immutable_guard'), 'completed Runs have a database immutability guard');
select ok(exists (select 1 from supabase_migrations.schema_migrations where version = '20260830140000'), 'formal Run Bundle migration is recorded');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-00000000e401', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm1-run-a@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('00000000-0000-0000-0000-00000000f401', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm1-run-b@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now());

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000e401', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
set local role authenticated;
select set_config('request.jwt.claim.sub', '', true);
select throws_ok(
  $$ select * from public.persist_account_sandbox_run_m1('00000000-0000-0000-0000-00000000e401', '00000000-0000-4000-8000-000000000401', '00000000-0000-4000-8000-000000000410', 30, '{}'::jsonb) $$,
  '42501',
  'unauthenticated',
  'an authenticated database role without an auth.uid() claim cannot persist a Run'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000e401', true);
select throws_ok(
  $$ select * from public.persist_account_sandbox_run_m1('00000000-0000-0000-0000-00000000f401', '00000000-0000-4000-8000-000000000401', '00000000-0000-4000-8000-000000000411', 30, '{}'::jsonb) $$,
  '42501',
  'unauthenticated',
  'a caller cannot substitute a foreign owner id'
);

select * from public.submit_seed_context_phase2(
  '00000000-0000-4000-8000-000000000401',
  '{"trackType":"crossroad","timeWindow":"30_days","questionText":"Should I accept the role?","situationSummary":"A manager and recruiter need an answer this week.","recentEvents":"An answer is needed this week.","keyPeopleText":"Manager and recruiter.","decisionOptions":"Accept or negotiate.","worries":"Timing is uncertain.","forbiddenActions":"Do not burn bridges.","safetyBoundaries":"Keep communication professional.","desiredOutput":"Compare stated options.","privacyAck":true,"privacySafetyAck":true}'::jsonb
);
select * from public.extract_key_people_phase3((select id from public.seed_contexts where submission_key = '00000000-0000-4000-8000-000000000401'), '00000000-0000-4000-8000-000000000402');
select * from public.mutate_key_people_phase3(
  (select id from public.seed_contexts where submission_key = '00000000-0000-4000-8000-000000000401'),
  '00000000-0000-4000-8000-000000000403',
  jsonb_build_array(jsonb_build_object('type', 'confirm', 'person_id', (select id::text from public.key_people where seed_context_id = (select id from public.seed_contexts where submission_key = '00000000-0000-4000-8000-000000000401') order by id limit 1)))
);
select * from public.generate_agent_snapshot_phase3((select id from public.seed_contexts where submission_key = '00000000-0000-4000-8000-000000000401'), '00000000-0000-4000-8000-000000000404', false);
select * from public.generate_relation_graph_phase3((select id from public.seed_contexts where submission_key = '00000000-0000-4000-8000-000000000401'), '00000000-0000-4000-8000-000000000405');
reset role;

create temporary table m1_run_fixture as
select
  g.id as graph_id,
  g.seed_context_id as seed_id,
  g.agent_snapshot_id as agent_snapshot_id,
  jsonb_build_object(
    'causalFingerprint', '0123456789abcdef01234567',
    'versions', jsonb_build_object('runtime', 'formal-account-sandbox-m1-v1', 'schema', 'formal-run-bundle-m1-v1', 'trajectory', 'trajectory-engine-v2-stage-4'),
    'inputSnapshot', jsonb_build_object(
      'ownerId', g.user_id,
      'seedContextId', g.seed_context_id,
      'graphSnapshotId', g.id,
      'agentSnapshotId', g.agent_snapshot_id,
      'horizonDays', 30,
      'deterministicSeed', 1701,
      'calibrationSnapshot', '{}'::jsonb,
      'agents', coalesce((
        select jsonb_agg(jsonb_build_object('id', a.id::text) order by a.id)
        from public.agent_profiles a
        where a.snapshot_id = g.agent_snapshot_id and a.user_id = g.user_id
      ), '[]'::jsonb),
      'edges', coalesce((
        select jsonb_agg(jsonb_build_object('id', e.id::text) order by e.id)
        from public.relation_edges e
        where e.graph_snapshot_id = g.id and e.user_id = g.user_id
      ), '[]'::jsonb)
    ),
    'events', jsonb_build_array(jsonb_build_object(
      'id', 'world_event_v2_m1_fixture',
      'eventType', 'controlled_transition',
      'evidenceClass', 'world_transition_simulation_evidence',
      'causalRealEvidenceIds', jsonb_build_array('evidence_fixture'),
      'branchId', 'branch_fixture',
      'beforeRevision', 1,
      'afterRevision', 2,
      'deltas', '[]'::jsonb,
      'operation', '{}'::jsonb,
      'createdAt', '2026-08-30T04:00:00.000Z'
    )),
    'claims', jsonb_build_array(jsonb_build_object(
      'id', 'claim_v2_m1_fixture',
      'claimType', 'scenario_frequency',
      'statement', 'A bounded branch occurred in the simulation.',
      'uncertaintyStatement', 'This is conditional simulation evidence, not a prediction.',
      'simulationEventIds', jsonb_build_array('world_event_v2_m1_fixture')
    )),
    'report', jsonb_build_object('claimIds', jsonb_build_array('claim_v2_m1_fixture'), 'title', 'Formal sandbox result'),
    'symbolicLensSnapshot', jsonb_build_object('mode', 'bounded_fusion', 'summary', 'Optional framing only')
  ) as bundle
from public.relation_graph_snapshots g
where g.user_id = '00000000-0000-0000-0000-00000000e401' and not g.graph_locked;
grant select on m1_run_fixture to service_role, authenticated;

-- Use the production reservation admission before the existing artifact,
-- ownership and feedback assertions. Only disposable fixture inputs change;
-- the canonical Event/Claim/Report payloads remain the original test payloads.
\ir ../test-fixtures/forecast_bundle.sql
create function pg_temp.m1_reserved_bundle(key_id uuid,template jsonb) returns jsonb language plpgsql security invoker as $$
declare reservation record; source jsonb; graph jsonb; profile_row jsonb; agents jsonb; edges jsonb; feedback jsonb; rules jsonb;
  real_now text:=to_char(date_trunc('milliseconds',clock_timestamp()) at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  select * into reservation from public.reserve_account_sandbox_run((select graph_id from m1_run_fixture),key_id,30,null);
  real_now:=to_char(date_trunc('milliseconds',clock_timestamp()) at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  source:=reservation.frozen_source_input; graph:=source->'relation_graph_snapshots'; profile_row:=nullif(source->'reality_profiles','null'::jsonb);
  select jsonb_agg(jsonb_build_object('id',a->'id','displayName',a->'display_name','sourceRole',a->'agent_type','actorType',case when a->>'agent_type' in ('user_core','user_variant') then 'self' when a->>'agent_type'='group' then 'organization' else 'third_party' end,'evidenceRefs',a->'evidence_refs') order by ord) into agents from jsonb_array_elements(source->'agent_profiles') with ordinality t(a,ord);
  select jsonb_agg(jsonb_build_object('id',e->'id','fromAgentId',e->'from_agent_id','toAgentId',e->'to_agent_id','relationshipType',e->'relationship_type','evidenceRefs',e->'evidence_refs') order by ord) into edges from jsonb_array_elements(source->'relation_edges') with ordinality t(e,ord);
  select jsonb_build_object('source','account_feedback','signals',coalesce(jsonb_agg(jsonb_build_object('rating',f->>'rating','targetType',f->>'target_type','createdAt',f->>'created_at') order by ord),'[]'::jsonb)) into feedback from jsonb_array_elements(source->'feedback_logs') with ordinality t(f,ord);
  rules:=jsonb_build_object('version','digital-life-rules-v1','graphSnapshotId',graph->'id','agentSnapshotId',graph->'agent_snapshot_id','profileRevision',coalesce(profile_row->'revision','0'::jsonb),'strategies','[]'::jsonb,'actions','[]'::jsonb);
  return pg_temp.with_forecast_lock(template||jsonb_build_object(
    'forecastTiming',jsonb_build_object('acceptedAt',reservation.accepted_at,'simulationStartAt',reservation.simulation_start_at,'boundaryAt',real_now,'lockedAt',real_now,'generatedPersistedAt',real_now),
    'sourceBoundary',jsonb_build_object('updatedAt',real_now),
    'inputSnapshot',jsonb_build_object('ownerId',graph->'user_id','seedContextId',graph->'seed_context_id','graphSnapshotId',graph->'id','agentSnapshotId',graph->'agent_snapshot_id','horizonDays',30,
      'acceptedAt',reservation.accepted_at,'startedAt',reservation.simulation_start_at,'graphLockedAt',graph->'locked_at','deterministicSeed',(('x'||left(encode(digest(convert_to((graph->>'id')||':'||key_id::text,'UTF8'),'sha256'),'hex'),7))::bit(28)::integer %1999999999)+1,
      'seedSummary',btrim(left(concat_ws(' ',source#>>'{seed_contexts,user_question}',source#>>'{seed_contexts,raw_context}'),4000)),
      'safetyLevel',graph->'safety_level','agents',agents,'edges',edges,'calibrationSnapshot',feedback,'digitalLifeModel',jsonb_build_object('rules',rules),
      'realityProfileSnapshot',jsonb_build_object('ownerId',graph->'user_id','seedContextId',graph->'seed_context_id','profileId',profile_row->'id','revision',coalesce(profile_row->'revision','0'::jsonb),'profile',public.formal_run_frozen_profile(profile_row))),
    'symbolicLensSnapshot',source->'symbolic_lens'));
end; $$;

set local role authenticated;
select throws_ok(
  $$ select * from public.persist_account_sandbox_run_m1('00000000-0000-0000-0000-00000000e401', (select graph_id from m1_run_fixture), '00000000-0000-4000-8000-000000000409', 30, (select bundle from m1_run_fixture)) $$,
  'P0001', 'graph_not_found', 'an unlocked Graph cannot start a formal Run'
);
reset role;
set local role authenticated;
select * from public.lock_relation_graph_phase3((select seed_id from m1_run_fixture), '00000000-0000-4000-8000-000000000406');
reset role;
set local role authenticated;
create temporary table m1_reserved_first as select pg_temp.m1_reserved_bundle('00000000-0000-4000-8000-000000000410',(select bundle from m1_run_fixture)) as bundle;
reset role;
update m1_run_fixture set bundle=(select bundle from m1_reserved_first);
set local role authenticated;
select lives_ok(
  $$ select * from public.persist_account_sandbox_run_m1('00000000-0000-0000-0000-00000000e401', (select graph_id from m1_run_fixture), '00000000-0000-4000-8000-000000000410', 30, (select bundle from m1_run_fixture)) $$,
  'a valid locked owner Graph persists one formal Run atomically'
);
reset role;
create temporary view m1_owned_runs as
select * from public.simulations
where user_id = '00000000-0000-0000-0000-00000000e401'
  and execution_version = 'formal-account-sandbox-m1-v1';
grant select on m1_owned_runs to service_role, authenticated;
select is((select count(*) from m1_owned_runs), 1::bigint, 'first request creates exactly one formal Run for the fixture account');
select is((select status from m1_owned_runs), 'completed'::public.simulation_status, 'the formal Run is completed only after its Bundle persists');
select is((select count(*) from public.simulation_ticks where simulation_id = (select id from m1_owned_runs)), 1::bigint, 'the Run has the expected canonical Tick count');
select is((select count(*) from public.event_logs where simulation_id = (select id from m1_owned_runs)), 1::bigint, 'the Run has the expected canonical Event count');
select is((select count(*) from public.claims where simulation_id = (select id from m1_owned_runs)), 1::bigint, 'the Run has the expected canonical Claim count');
select is((select count(*) from public.reports where simulation_id = (select id from m1_owned_runs)), 1::bigint, 'the Run has exactly one canonical Report');
select ok(not exists (
  select 1 from public.claims c
  left join public.event_logs e on e.id = any(c.evidence_event_ids) and e.simulation_id = c.simulation_id and e.user_id = c.user_id
  where c.simulation_id = (select id from m1_owned_runs) and e.id is null
), 'every Claim evidence id resolves to an Event from the same owner Run');
select ok(not exists (
  select 1 from public.reports r
  left join public.claims c on c.id = any(r.claim_ids) and c.simulation_id = r.simulation_id and c.user_id = r.user_id
  where r.simulation_id = (select id from m1_owned_runs) and c.id is null
), 'the Report references only Claims from the same owner Run');
select ok((select e.created_at <= c.created_at and c.created_at <= r.created_at from public.event_logs e join public.claims c on c.simulation_id=e.simulation_id join public.reports r on r.simulation_id=e.simulation_id where e.simulation_id=(select id from m1_owned_runs) limit 1), 'Event then Claim then Report persistence order is observable');
select ok((select symbolic_lens_snapshot = (select bundle->'symbolicLensSnapshot' from m1_run_fixture) from m1_owned_runs), 'Symbolic Lens is stored as a separate non-causal snapshot');
select ok((select result_bundle #- '{forecastTiming,persistedAt}' = (select bundle from m1_run_fixture) from m1_owned_runs), 'the immutable Run retains the complete canonical result Bundle plus actual database persistence time');

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000e401',true);
set local role authenticated;
select throws_ok($$ insert into public.simulations (
  user_id,seed_context_id,version,status,track,time_horizon,tick_count,
  frozen_agent_profile_ids,frozen_relation_edge_ids,safety_level,trace_id,
  writer_version,idempotency_key,graph_snapshot_id,agent_snapshot_id,
  input_snapshot,deterministic_seed,execution_version,schema_version,
  engine_version,run_phase,request_hash,calibration_snapshot,destiny_mode,
  symbolic_lens_snapshot
) select user_id,seed_context_id,version,'running'::public.simulation_status,track,time_horizon,tick_count,
  frozen_agent_profile_ids,frozen_relation_edge_ids,safety_level,trace_id,
  writer_version,'direct-run:'||id::text,graph_snapshot_id,agent_snapshot_id,
  input_snapshot,deterministic_seed,execution_version,schema_version,
  engine_version,'persisting',repeat('a',64),calibration_snapshot,destiny_mode,
  symbolic_lens_snapshot from m1_owned_runs limit 1 $$,'42501',null,'authenticated owner cannot insert a Run while the transaction writer gate is closed');
select lives_ok($test$
do $body$
begin
  update public.simulations set result_bundle=result_bundle where id=(select id from m1_owned_runs);
  if found then
    raise exception using errcode='P0001', message='direct_run_update_succeeded';
  end if;
end
$body$;
$test$,'authenticated owner cannot update a Run while the transaction writer gate is closed');
select throws_ok($$ insert into public.simulation_ticks (
  user_id,simulation_id,version,tick_index,time_label,environment_state,
  agent_state_snapshot,relation_graph_snapshot,summary,trace_id,writer_version,
  idempotency_key,branch_id,tick_payload
) select auth.uid(),id,'formal-tick-m1-v1',99,'blocked direct insert','{}','{}','{}',
  'Blocked direct Tick','direct-trace','formal-account-sandbox-m1-v1',
  'direct-tick:'||id::text,'blocked','{}' from m1_owned_runs limit 1 $$,'42501',null,'authenticated owner cannot insert a Tick outside the controlled writer');
select throws_ok($$ insert into public.event_logs (
  user_id,simulation_id,simulation_tick_id,version,event_type,agent_ids,
  relation_edge_ids,summary,before_state,after_state,edge_weight_deltas,
  confidence,source,trace_id,writer_version,idempotency_key,event_payload
) select auth.uid(),r.id,t.id,'formal-event-m1-v1','blocked_direct_insert','{}','{}',
  'Blocked direct Event','{}','{}','[]',50,'v2_controlled_transition','direct-trace',
  'formal-account-sandbox-m1-v1','direct-event:'||r.id::text,'{}'
  from m1_owned_runs r join public.simulation_ticks t on t.simulation_id=r.id limit 1 $$,'42501',null,'authenticated owner cannot insert an Event outside the controlled writer');
select throws_ok($$ insert into public.claims (
  user_id,simulation_id,version,claim_type,summary,confidence,risk_level,
  evidence_event_ids,related_agent_ids,related_relation_edge_ids,is_paid_locked,
  safety_notes,trace_id,writer_version,idempotency_key,claim_payload
) select auth.uid(),r.id,'formal-claim-m1-v1','scenario_frequency','Blocked direct Claim',
  50,'low'::public.claim_risk_level,array[(select e.id from public.event_logs e where e.simulation_id=r.id limit 1)],
  '{}','{}',false,'[]','direct-trace','formal-account-sandbox-m1-v1',
  'direct-claim:'||r.id::text,'{}' from m1_owned_runs r limit 1 $$,'42501',null,'authenticated owner cannot insert a Claim outside the controlled writer');
select throws_ok($$ insert into public.reports (
  user_id,simulation_id,version,status,claim_ids,free_preview,paid_sections,
  disclaimer,model_version,prompt_version,trace_id,cost_estimate,error_code,
  writer_version,idempotency_key,report_payload
) select auth.uid(),r.id,'formal-report-m1-v1','preview_ready'::public.report_status,
  array[(select c.id from public.claims c where c.simulation_id=r.id limit 1)],
  '{}','{}','Blocked direct Report','model', 'prompt','direct-trace',0,null,
  'formal-account-sandbox-m1-v1','direct-report:'||r.id::text,'{}'
  from m1_owned_runs r limit 1 $$,'42501',null,'authenticated owner cannot insert a Report outside the controlled writer');
select is((select count(*) from public.simulation_run_idempotency_receipts where user_id=auth.uid()),0::bigint,'owner receipt rows remain hidden when the transaction writer gate is closed');
select throws_ok($$ insert into public.simulation_run_idempotency_receipts(user_id,graph_snapshot_id,idempotency_key,request_hash,simulation_id)
  select auth.uid(),graph_snapshot_id,gen_random_uuid(),repeat('b',64),id from m1_owned_runs limit 1 $$,'42501',null,'authenticated owner cannot forge an idempotency receipt outside the controlled writer');
reset role;

select set_config('app.m1_run_count', (select count(*)::text from m1_owned_runs), true);
select set_config('app.m1_event_count', (select count(*)::text from public.event_logs where simulation_id=(select id from m1_owned_runs)), true);
select set_config('app.m1_first_run_created_at', (select created_at::text from m1_owned_runs), true);
set local role authenticated;
select is((select idempotent from public.persist_account_sandbox_run_m1('00000000-0000-0000-0000-00000000e401', (select graph_id from m1_run_fixture), '00000000-0000-4000-8000-000000000410', 30, (select bundle from m1_run_fixture))), true, 'same owner key and content returns an explicit idempotent replay');
reset role;
select is(coalesce(nullif(current_setting('app.m1_run_rpc', true), ''), 'off'), 'off', 'idempotent replay closes the transaction writer gate before its early return');
select is((select count(*) from m1_owned_runs), current_setting('app.m1_run_count')::bigint, 'idempotent replay creates no duplicate Run');
select is((select count(*) from public.event_logs where simulation_id=(select id from m1_owned_runs)), current_setting('app.m1_event_count')::bigint, 'idempotent replay creates no duplicate Event');
set local role authenticated;
select throws_ok(
  $$ select * from public.persist_account_sandbox_run_m1('00000000-0000-0000-0000-00000000e401', (select graph_id from m1_run_fixture), '00000000-0000-4000-8000-000000000410', 30, jsonb_set((select bundle from m1_run_fixture), '{symbolicLensSnapshot,summary}', '"changed"')) $$,
  'P0001', 'invalid_run_bundle', 'same owner key cannot replace its frozen Symbolic source'
);
select throws_ok(
  $$ select * from public.persist_account_sandbox_run_m1('00000000-0000-0000-0000-00000000f401', (select graph_id from m1_run_fixture), '00000000-0000-4000-8000-000000000411', 30, jsonb_set((select bundle from m1_run_fixture), '{inputSnapshot,ownerId}', '"00000000-0000-0000-0000-00000000f401"')) $$,
  '42501', 'unauthenticated', 'a foreign owner cannot bind another account Graph'
);
select throws_ok(
  $$ select * from public.persist_account_sandbox_run_m1('00000000-0000-0000-0000-00000000e401', (select graph_id from m1_run_fixture), '00000000-0000-4000-8000-000000000412', 30, jsonb_set(pg_temp.m1_reserved_bundle('00000000-0000-4000-8000-000000000412',(select bundle from m1_run_fixture)), '{claims,0,simulationEventIds,0}', '"world_event_v2_missing"')) $$,
  'P0001', 'claim_evidence_invalid', 'a Claim with foreign or missing Event evidence aborts the Bundle'
);
reset role;
select is((select count(*) from m1_owned_runs), current_setting('app.m1_run_count')::bigint, 'a failed Bundle leaves no partial Run');
select is((select count(*) from public.event_logs where simulation_id=(select id from m1_owned_runs)), current_setting('app.m1_event_count')::bigint, 'a failed Bundle leaves no partial Event');
select throws_ok($$ update public.simulations set result_bundle=result_bundle where user_id='00000000-0000-0000-0000-00000000e401' and execution_version='formal-account-sandbox-m1-v1' $$, '42501', 'completed_run_immutable', 'a completed formal Run cannot be updated');
select throws_ok($$ delete from public.simulations where user_id='00000000-0000-0000-0000-00000000e401' and execution_version='formal-account-sandbox-m1-v1' $$, '42501', 'completed_run_immutable', 'a completed formal Run cannot be deleted');
select throws_ok($$ update public.event_logs set event_payload=event_payload where simulation_id=(select id from m1_owned_runs) $$, '42501', 'completed_run_immutable', 'a completed formal Event cannot be updated');
select throws_ok($$ delete from public.claims where simulation_id=(select id from m1_owned_runs) $$, '42501', 'completed_run_immutable', 'a completed formal Claim cannot be deleted');
select is(coalesce(nullif(current_setting('app.m1_run_rpc', true), ''), 'off'), 'off', 'the formal writer guard is closed after success and failure paths');

select set_config('app.m1_bundle_hash',(select md5(result_bundle::text) from m1_owned_runs),true);
select set_config('app.m1_run_id',(select id::text from m1_owned_runs),true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000e401',true);
select set_config('request.jwt.claim.role','authenticated',true);
set local role authenticated;
select lives_ok($$ select * from public.append_account_sandbox_feedback_m1((select id from m1_owned_runs),'useful','Clear evidence chain','00000000-0000-4000-8000-000000000430') $$,'owned completed Run accepts append-only feedback');
select is((select idempotent from public.append_account_sandbox_feedback_m1((select id from m1_owned_runs),'useful','Clear evidence chain','00000000-0000-4000-8000-000000000430')),true,'same feedback key and content replays idempotently');
select throws_ok($$ select * from public.append_account_sandbox_feedback_m1((select id from m1_owned_runs),'off','Changed content','00000000-0000-4000-8000-000000000430') $$,'P0001','idempotency_key_content_conflict','same feedback key with changed content conflicts');
reset role;
select is((select count(*) from public.feedback_logs where user_id='00000000-0000-0000-0000-00000000e401' and version='formal-run-feedback-m1-v1'),1::bigint,'feedback replay creates no duplicate row');
select throws_ok($$ update public.feedback_logs set comment=comment where user_id='00000000-0000-0000-0000-00000000e401' and version='formal-run-feedback-m1-v1' $$,'42501','formal_feedback_immutable','formal feedback cannot be updated');
select throws_ok($$ delete from public.feedback_logs where user_id='00000000-0000-0000-0000-00000000e401' and version='formal-run-feedback-m1-v1' $$,'42501','formal_feedback_immutable','formal feedback cannot be deleted');

select has_function('public','append_account_sandbox_feedback_m2',array['uuid','text','text','text','text','uuid'],'targeted append-only feedback uses one versioned RPC');
select ok(not (select prosecdef from pg_proc where oid=to_regprocedure('public.append_account_sandbox_feedback_m2(uuid,text,text,text,text,uuid)')),'targeted feedback remains SECURITY INVOKER');
select function_privs_are('public','append_account_sandbox_feedback_m2',array['uuid','text','text','text','text','uuid'],'anon',array[]::text[],'anonymous users cannot append targeted feedback');
select function_privs_are('public','append_account_sandbox_feedback_m2',array['uuid','text','text','text','text','uuid'],'authenticated',array['EXECUTE'],'authenticated owners use only the validated targeted feedback RPC');
select ok(exists(select 1 from pg_trigger where tgrelid=to_regclass('public.feedback_logs') and tgname='feedback_logs_m2_immutable_guard'),'targeted feedback has its own immutable-row guard');
select ok(exists(select 1 from pg_indexes where schemaname='public' and tablename='feedback_logs' and indexname='feedback_logs_m2_owner_idempotency_unique'),'targeted feedback idempotency is owner-scoped');
select ok(exists(select 1 from pg_trigger where tgrelid=to_regclass('public.feedback_logs') and tgname='feedback_logs_m2_writer_guard'),'direct browser inserts cannot bypass targeted feedback validation');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000e401',true);
select set_config('request.jwt.claim.role','authenticated',true);
set local role authenticated;
select throws_ok($$ insert into public.feedback_logs(user_id,seed_context_id,simulation_id,target_type,target_id,rating,comment,agent_correction,edge_correction_note,version,writer_version,idempotency_key,request_hash) values(auth.uid(),(select seed_context_id from m1_owned_runs),(select id from m1_owned_runs),'claim','claim_v2_m1_fixture','off','','{}','','formal-run-feedback-m2-v1','formal-run-feedback-m2-v1','00000000-0000-4000-8000-000000000437',repeat('a',64)) $$,'42501','formal_feedback_writer_required','a browser cannot bypass the controlled targeted feedback writer');
select lives_ok($$ select * from public.append_account_sandbox_feedback_m2((select id from m1_owned_runs),'claim','claim-1','off','The evidence does not support this conclusion.','00000000-0000-4000-8000-000000000431') $$,'a user can attach correction feedback to a displayed Claim');
select is((select idempotent from public.append_account_sandbox_feedback_m2((select id from m1_owned_runs),'claim','claim-1','off','The evidence does not support this conclusion.','00000000-0000-4000-8000-000000000431')),true,'same targeted feedback replays idempotently');
select throws_ok($$ select * from public.append_account_sandbox_feedback_m2((select id from m1_owned_runs),'claim','claim-1','accurate','Changed feedback','00000000-0000-4000-8000-000000000431') $$,'P0001','idempotency_key_content_conflict','same targeted key cannot change category, target, rating, or note');
select lives_ok($$ select * from public.append_account_sandbox_feedback_m2((select id from m1_owned_runs),'agent','person-1','partly_right','One detail is missing.','00000000-0000-4000-8000-000000000432') $$,'a user can attach mismatch feedback to a frozen participant');
select lives_ok($$ select * from public.append_account_sandbox_feedback_m2((select id from m1_owned_runs),'relation_edge','relation-1','off','This relationship label is wrong.','00000000-0000-4000-8000-000000000433') $$,'a user can attach judgment feedback to a frozen relation');
select throws_ok($$ select * from public.append_account_sandbox_feedback_m2((select id from m1_owned_runs),'strategy','strategy-1','useful','','00000000-0000-4000-8000-000000000434') $$,'P0001','invalid_feedback','feedback cannot target a Strategy absent from this Run');
select throws_ok($$ select * from public.append_account_sandbox_feedback_m2((select id from m1_owned_runs),'claim','claim-1','useful','','00000000-0000-4000-8000-000000000435') $$,'P0001','invalid_feedback','Claim feedback cannot use an overall-result rating');
reset role;
select is((select count(*) from public.feedback_logs where user_id='00000000-0000-0000-0000-00000000e401' and version='formal-run-feedback-m2-v1'),3::bigint,'three distinct targeted categories append exactly three rows');
select is((select target_id from public.feedback_logs where idempotency_key='00000000-0000-4000-8000-000000000431'),'claim_v2_m1_fixture','Claim ordinal resolves to the canonical frozen Claim, not a browser ID');
select is((select target_id from public.feedback_logs where idempotency_key='00000000-0000-4000-8000-000000000432'),(select input_snapshot#>>'{agents,0,id}' from m1_owned_runs),'participant ordinal resolves to the canonical frozen Agent');
select is((select target_id from public.feedback_logs where idempotency_key='00000000-0000-4000-8000-000000000433'),(select input_snapshot#>>'{edges,0,id}' from m1_owned_runs),'relation ordinal resolves to the canonical frozen Edge');
select throws_ok($$ update public.feedback_logs set comment=comment where idempotency_key='00000000-0000-4000-8000-000000000431' $$,'42501','formal_feedback_immutable','targeted feedback cannot be updated');
select throws_ok($$ delete from public.feedback_logs where idempotency_key='00000000-0000-4000-8000-000000000431' $$,'42501','formal_feedback_immutable','targeted feedback cannot be deleted');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000f401',true);
set local role authenticated;
select throws_ok($$ select * from public.append_account_sandbox_feedback_m2(current_setting('app.m1_run_id')::uuid,'claim','claim-1','off','','00000000-0000-4000-8000-000000000436') $$,'P0001','run_not_found','another account cannot attach feedback to a foreign Run');
reset role;
select is((select md5(result_bundle::text) from m1_owned_runs),current_setting('app.m1_bundle_hash'),'targeted feedback leaves every historical Result Bundle unchanged');
select ok((select calibration_snapshot='{"source":"account_feedback","signals":[]}'::jsonb from m1_owned_runs),'targeted feedback does not mutate the frozen calibration input of an old Run');

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000f401',true);
set local role authenticated;
select throws_ok($$ select * from public.append_account_sandbox_feedback_m1(current_setting('app.m1_run_id')::uuid,'mixed','','00000000-0000-4000-8000-000000000431') $$,'P0001','run_not_found','another account cannot append feedback to the Run');
reset role;
select is((select md5(result_bundle::text) from m1_owned_runs),current_setting('app.m1_bundle_hash'),'feedback does not rewrite the historical Run Bundle');
select ok((select calibration_snapshot='{"source":"account_feedback","signals":[]}'::jsonb from m1_owned_runs),'historical calibration snapshot stays frozen after later feedback');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000e401',true);
set local role authenticated;
select lives_ok($$ select * from public.persist_account_sandbox_run_m1(
  '00000000-0000-0000-0000-00000000e401',(select graph_id from m1_run_fixture),'00000000-0000-4000-8000-000000000440',30,
  pg_temp.m1_reserved_bundle('00000000-0000-4000-8000-000000000440',jsonb_set((select bundle from m1_run_fixture),'{causalFingerprint}','"abcdef0123456789abcdef01"'))
) $$,'a later owner Run persists beside the historical Run');
reset role;
select is((select count(*) from m1_owned_runs),2::bigint,'two immutable Runs coexist for the same account');
select ok((select calibration_snapshot='{"source":"account_feedback","signals":[]}'::jsonb from public.simulations where idempotency_key='00000000-0000-4000-8000-000000000410') and (select jsonb_array_length(calibration_snapshot->'signals')=4 from public.simulations where idempotency_key='00000000-0000-4000-8000-000000000440'),'feedback calibration appears only on the later Run');
select ok(
  exists (select 1 from supabase_migrations.schema_migrations where version = '20260830210000')
  and (select column_default from information_schema.columns where table_schema='public' and table_name='simulations' and column_name='created_at') = 'clock_timestamp()'
  and (select created_at > current_setting('app.m1_first_run_created_at')::timestamptz from public.simulations where idempotency_key='00000000-0000-4000-8000-000000000440')
  and (select idempotency_key from m1_owned_runs order by created_at desc,id desc limit 1) = '00000000-0000-4000-8000-000000000440',
  'History ordering preserves later Run creation order inside one transaction'
);

select * from finish();
rollback;
