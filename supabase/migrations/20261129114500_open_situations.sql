begin;
-- Change only the relevant clauses of the established, versioned writers.
create function pg_temp.revise_scene_writer(target regprocedure, old_text text, new_text text)
returns void language plpgsql as $$
declare definition text := pg_get_functiondef(target);
begin
  if strpos(definition,old_text)=0 or strpos(substr(definition,strpos(definition,old_text)+length(old_text)),old_text)>0 then
    raise exception 'Unexpected source in %',target;
  end if;
  execute replace(definition,old_text,new_text);
end; $$;

alter table public.seed_contexts alter column scenario_type set default 'open_situation';
alter table public.seed_contexts drop constraint seed_contexts_phase2_submitted_contract;

alter table public.seed_contexts add constraint seed_contexts_phase2_submitted_contract check (
  status <> 'submitted' or (
    ((simulation_track = 'crossroad' and time_horizon in ('30_days','90_days') and scenario_type in ('open_situation','career_decision'))
      or (simulation_track = 'life_climate' and time_horizon in ('1_year','3_years','5_years') and scenario_type = 'life_structure'))
    and length(trace_id)>0 and trace_id is not null and submission_key is not null and length(payload_hash)=64
    and payload_hash is not null and consent_event_id is not null and submitted_at is not null and frozen_at is not null
  )
);


alter policy seed_contexts_insert_own on public.seed_contexts with check (
  auth.uid() is not null and auth.uid()=user_id and status='submitted' and simulation_track='crossroad'
  and time_horizon in ('30_days','90_days') and scenario_type='open_situation'
);

-- Preserve literal labels from lists and explicitly identified participants in prose.
create or replace function public.scene_participant_labels(payload jsonb) returns text[]
language sql immutable security invoker set search_path=pg_catalog as $$
 with explicit_labels as (
   select label, n from jsonb_array_elements_text(coalesce(payload->'participantLabels','[]')) with ordinality as a(label,n)
   union all
   select label,n+100 from regexp_split_to_table(coalesce(payload->>'keyPeopleText',''),'[、，,；;\n]+|[[:space:]]+and[[:space:]]+') with ordinality as a(label,n)
   where jsonb_array_length(coalesce(payload->'participantLabels','[]'))=0
 ), written_lists as (
   select (regexp_split_to_array(captures[1],'分别|一起|共同|商量|协商|协作|沟通'))[1] names,n
   from regexp_matches(coalesce(payload->>'situationSummary',''),
     '我(?:需要|准备|已经|要|会)?[与和跟]([^。！？；;，,[:space:]]{1,100})(?:分别|一起|共同|商量|协商|协作|沟通)','g') with ordinality as a(captures,n)
   union all
   select captures[1],100+n from regexp_matches(coalesce(payload->>'situationSummary',''),
     '(?:参与者|参与人|在场者)[：:]([^。！？；;\n]{1,160})','g') with ordinality as a(captures,n)
 ), mentions as (
   select label,n from explicit_labels
   union all select name,1000+w.n*100+a.n from written_lists w cross join lateral regexp_split_to_table(w.names,'[、，,]') with ordinality as a(name,n)
 ), normalized as (
   select btrim(label,' .。') name,min(n) position from mentions group by btrim(label,' .。')
 )
 select coalesce(array_agg(name order by position),'{}') from (
   select name,position from normalized where length(name) between 1 and 120
   and lower(name) not in ('我','自己','本人','我自己','只有我','只有本人','无','没有','暂无','none','myself','me','n/a')
   order by position limit 25
 ) shortlist
$$;

select pg_temp.revise_scene_writer('public.submit_seed_context_phase2(uuid,jsonb)',
$old$'career_decision'$old$,
$new$'open_situation'$new$);

select pg_temp.revise_scene_writer('public.submit_seed_context_phase2(uuid,jsonb,jsonb)',
$old$'career_decision'$old$,
$new$'open_situation'$new$);

select pg_temp.revise_scene_writer('public.submit_seed_context_phase2(uuid,jsonb)',
$old$array(select jsonb_array_elements_text(coalesce(p_payload->'participantLabels','[]'::jsonb)))$old$,
$new$public.scene_participant_labels(p_payload)$new$);

select pg_temp.revise_scene_writer('public.submit_seed_context_phase2(uuid,jsonb,jsonb)',
$old$tick_granularity, raw_context,$old$,
$new$participant_hints, tick_granularity, raw_context,$new$);

select pg_temp.revise_scene_writer('public.submit_seed_context_phase2(uuid,jsonb,jsonb)',
$old$'weekly',btrim(p_payload$old$,
$new$public.scene_participant_labels(p_payload),'weekly',btrim(p_payload$new$);

CREATE OR REPLACE FUNCTION public.extract_key_people_phase3(p_seed_context_id uuid, p_idempotency_key uuid)
 RETURNS TABLE(idempotent boolean, people jsonb)
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_seed public.seed_contexts%rowtype;
  v_receipt record;
  v_candidate jsonb;
  v_candidate_id uuid;
  v_candidate_ids uuid[] := '{}'::uuid[];
  v_hash text;
  v_fingerprint text;
  v_evidence_ref text;
  v_status public.key_person_status;
  v_actual_count integer;
begin
  if v_user_id is null then
    raise exception using errcode = 'P0001', message = 'unauthenticated';
  end if;
  if p_seed_context_id is null or p_idempotency_key is null then
    raise exception using errcode = 'P0001', message = 'key_people_invalid';
  end if;

  select * into v_seed
  from public.seed_contexts
  where id = p_seed_context_id
    and user_id = v_user_id
    and status = 'submitted'
    and simulation_track = 'crossroad'
    and version = 'phase2-submitted-v1'
    and submitted_at is not null
    and frozen_at is not null
    and payload_hash is not null;
  if not found then
    raise exception using errcode = 'P0001', message = 'seed_not_found';
  end if;

  perform set_config('app.phase3_key_people_rpc', 'on', true);
  v_hash := encode(
    digest(
      convert_to(
        jsonb_build_object(
          'extractor_version', 'phase3-db-deterministic-v2',
          'seed_context_id', v_seed.id,
          'seed_payload_hash', v_seed.payload_hash
        )::text,
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );

  -- Every Key People mutation for one Seed shares the same first lock. The
  -- second lock preserves content-bound idempotency without lock-order cycles.
  perform pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':phase3-key-people:' || p_seed_context_id::text, 0)
  );
  perform pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':extract:' || p_idempotency_key::text, 0)
  );

  select content_hash, seed_context_id, person_ids
  into v_receipt
  from public.key_people_idempotency_receipts
  where user_id = v_user_id
    and operation_kind = 'extract'
    and idempotency_key = p_idempotency_key;
  if found then
    if v_receipt.content_hash <> v_hash
      or v_receipt.seed_context_id <> p_seed_context_id
    then
      raise exception using errcode = 'P0001', message = 'idempotency_key_content_conflict';
    end if;

    select count(*) into v_actual_count
    from public.key_people
    where user_id = v_user_id
      and seed_context_id = p_seed_context_id
      and id = any(v_receipt.person_ids);
    if v_actual_count <> cardinality(v_receipt.person_ids) then
      raise exception using errcode = 'P0001', message = 'persistence_failed';
    end if;

    select coalesce(jsonb_agg(jsonb_build_object(
      'id', id,
      'display_name', display_name,
      'relationship_to_user', relationship_to_user,
      'role_type', role_type,
      'confidence', confidence,
      'known_evidence', known_evidence,
      'missing_fields', missing_fields,
      'status', status,
      'merged_into_id', merged_into_id,
      'evidence_refs', evidence_refs,
      'version', version
    ) order by created_at, id), '[]'::jsonb) into people
    from public.key_people
    where user_id = v_user_id and seed_context_id = p_seed_context_id;
    idempotent := true;
    return next;
    return;
  end if;

  for v_candidate in
    select jsonb_build_object('display_name',label,'relationship_to_user','本人列出的参与者',
      'role_type','participant','confidence',70,'known_evidence',jsonb_build_array(label),
      'missing_fields','[]'::jsonb,'source','key_people_text')
    from unnest(v_seed.participant_hints) with ordinality as names(label,position)
    order by position
  loop
    v_status := case
      when (v_candidate->>'confidence')::numeric < 70
        then 'needs_confirmation'::public.key_person_status
      else 'candidate'::public.key_person_status
    end;
    v_fingerprint := encode(
      digest(convert_to(v_candidate::text, 'UTF8'), 'sha256'),
      'hex'
    );
    v_evidence_ref := 'seed_context:' || p_seed_context_id::text || ':' || substring(v_fingerprint from 1 for 16);
    v_candidate_id := null;

    begin
      insert into public.key_people (
        user_id,
        seed_context_id,
        display_name,
        relationship_to_user,
        role_type,
        confidence,
        known_evidence,
        missing_fields,
        status,
        evidence_refs,
        version,
        writer_version,
        trace_id,
        source,
        field_sources,
        idempotency_key,
        extraction_fingerprint
      ) values (
        v_user_id,
        p_seed_context_id,
        v_candidate->>'display_name',
        v_candidate->>'relationship_to_user',
        v_candidate->>'role_type',
        (v_candidate->>'confidence')::numeric,
        v_candidate->'known_evidence',
        v_candidate->'missing_fields',
        v_status,
        jsonb_build_array(v_evidence_ref),
        'phase3-key-person-v1',
        'phase3-key-people-rpc-v3',
        gen_random_uuid()::text,
        v_candidate->>'source',
        jsonb_build_object(
          'display_name', 'deterministic_extractor',
          'relationship_to_user', 'deterministic_extractor',
          'role_type', 'deterministic_extractor',
          'confidence', 'deterministic_extractor'
        ),
        p_idempotency_key,
        v_fingerprint
      )
      returning id into v_candidate_id;
    exception when unique_violation then
      -- The browser cannot SELECT the private fingerprint. The deterministic
      -- evidence reference is product-safe and maps the conflict to one row.
      select id into v_candidate_id
      from public.key_people
      where user_id = v_user_id
        and seed_context_id = p_seed_context_id
        and evidence_refs @> jsonb_build_array(v_evidence_ref)
      for update;
    end;

    if v_candidate_id is null then
      raise exception using errcode = 'P0001', message = 'persistence_failed';
    end if;
    v_candidate_ids := array_append(v_candidate_ids, v_candidate_id);
  end loop;

  select coalesce(array_agg(distinct person_id order by person_id), '{}'::uuid[])
  into v_candidate_ids
  from unnest(v_candidate_ids) as candidate_ids(person_id);

  insert into public.key_people_idempotency_receipts (
    user_id,
    seed_context_id,
    operation_kind,
    idempotency_key,
    content_hash,
    person_ids
  ) values (
    v_user_id,
    p_seed_context_id,
    'extract',
    p_idempotency_key,
    v_hash,
    v_candidate_ids
  );

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id,
    'display_name', display_name,
    'relationship_to_user', relationship_to_user,
    'role_type', role_type,
    'confidence', confidence,
    'known_evidence', known_evidence,
    'missing_fields', missing_fields,
    'status', status,
    'merged_into_id', merged_into_id,
    'evidence_refs', evidence_refs,
    'version', version
  ) order by created_at, id), '[]'::jsonb) into people
  from public.key_people
  where user_id = v_user_id and seed_context_id = p_seed_context_id;
  idempotent := false;
  return next;
end;
$function$;

select pg_temp.revise_scene_writer('public.generate_relation_graph_phase3(uuid,uuid)',
$old$  if (select count(*) from public.agent_profiles where snapshot_id=v_agent.id and user_id=v_user and seed_context_id=p_seed_context_id) < 2 then raise exception using errcode='P0001',message='agent_snapshot_invalid'; end if;$old$,
$new$  -- A verified core self can form a singleton graph.$new$);

select pg_temp.revise_scene_writer('public.generate_relation_graph_phase3(uuid,uuid)',
$old$if not exists(select 1 from public.relation_edges where graph_snapshot_id=v_graph) then$old$,
$new$if exists(select 1 from public.agent_profiles where snapshot_id=v_agent.id and id<>v_core.id)
     and not exists(select 1 from public.relation_edges where graph_snapshot_id=v_graph) then$new$);

select pg_temp.revise_scene_writer('public.generate_relation_graph_phase3(uuid,uuid)',
$old$else 'professional' end;$old$,
$new$when v_seed.scenario_type='open_situation' then 'participant' else 'professional' end;$new$);

select pg_temp.revise_scene_writer('public.generate_relation_graph_phase3(uuid,uuid)',
$old$  select jsonb_agg(jsonb_build_object('id',id,'graph_snapshot_id',graph_snapshot_id,'agent_snapshot_id',agent_snapshot_id,'from_agent_id',from_agent_id,'to_agent_id',to_agent_id,'version',version,'relationship_type',relationship_type,'weights',weights,'confidence',confidence,'evidence_refs',evidence_refs,'safety_level',safety_level) order by created_at,id) into edges from public.relation_edges where graph_snapshot_id=v_graph;$old$,
$new$  select coalesce(jsonb_agg(jsonb_build_object('id',id,'graph_snapshot_id',graph_snapshot_id,'agent_snapshot_id',agent_snapshot_id,'from_agent_id',from_agent_id,'to_agent_id',to_agent_id,'version',version,'relationship_type',relationship_type,'weights',weights,'confidence',confidence,'evidence_refs',evidence_refs,'safety_level',safety_level) order by created_at,id),'[]'::jsonb) into edges from public.relation_edges where graph_snapshot_id=v_graph;$new$);

select pg_temp.revise_scene_writer('public.lock_relation_graph_phase3(uuid,uuid)',
$old$  if not exists (
    select 1 from public.relation_edges e$old$,
$new$  if not (select count(*)=1 and bool_and(agent_type='user_core' and jsonb_array_length(evidence_refs)>0)
      from public.agent_profiles where snapshot_id=v_agent.id and user_id=v_user and seed_context_id=p_seed_context_id)
    and not exists (
    select 1 from public.relation_edges e$new$);

select pg_temp.revise_scene_writer('public.reserve_account_sandbox_run(uuid,uuid,integer,jsonb,jsonb,jsonb)',
$old$  if agent_rows is null or edge_rows is null$old$,
$new$  if jsonb_array_length(agent_rows)=1 and agent_rows#>>'{0,agent_type}'='user_core' then
    edge_rows:=coalesce(edge_rows,'[]'::jsonb);
  end if;
  if agent_rows is null or edge_rows is null$new$);

select pg_temp.revise_scene_writer('public.formal_run_bundle_matches_reservation_before_symbolic(jsonb,jsonb,timestamp with time zone,timestamp with time zone,integer)',
$old$formal_run_normalize_json(expected_edges)$old$,
$new$formal_run_normalize_json(coalesce(expected_edges,'[]'::jsonb))$new$);

select pg_temp.revise_scene_writer('public.formal_world_guard_attempt_source_valid_v3(jsonb,jsonb,timestamp with time zone,timestamp with time zone,integer)',
$old$formal_run_normalize_json(expected_edges)$old$,
$new$formal_run_normalize_json(coalesce(expected_edges,'[]'::jsonb))$new$);

select pg_temp.revise_scene_writer('public.digital_life_model_draft_source_v1()',
$old$select jsonb_agg(to_jsonb(e) order by e.id)$old$,
$new$select coalesce(jsonb_agg(to_jsonb(e) order by e.id),'[]'::jsonb)$new$);

select pg_temp.revise_scene_writer('public.digital_life_model_draft_rules_valid_v1(jsonb,jsonb,integer)',
$old$jsonb_array_length(edges) not between 1 and 200$old$,
$new$jsonb_array_length(edges) not between 0 and 200
    or (jsonb_array_length(edges)=0 and not (jsonb_array_length(agents)=1 and agents#>>'{0,agent_type}'='user_core'))$new$);

select pg_temp.revise_scene_writer('public.formal_world_guard_initial_authority_v3(jsonb,jsonb,jsonb,text,text,timestamp with time zone,integer)',
$old$'relationType','collaborates_with'$old$,
$new$'relationType',case when edge->>'relationship_type'='participant' then 'participates_with' else 'collaborates_with' end$new$);

select pg_temp.revise_scene_writer('public.formal_world_guard_environment_bundle_valid_v3(jsonb,jsonb,timestamptz,integer)',
$old$jsonb_array_elements(world->'worldEvents') e where e#>>'{operation,actionType}'='update_external_variable' and e#>>'{operation,variableId}'=variable_id and (rule_event is null or e->'id' is distinct from rule_event->'id')$old$,
$new$jsonb_array_elements(world->'worldEvents') as events(item) where events.item#>>'{operation,actionType}'='update_external_variable' and events.item#>>'{operation,variableId}'=variable_id and (rule_event is null or events.item->'id' is distinct from rule_event->'id')$new$);

select pg_temp.revise_scene_writer('public.formal_world_guard_environment_bundle_valid_v3(jsonb,jsonb,timestamptz,integer)',
$old$jsonb_array_elements(world->'externalVariables') v where v->'id'=e#>'{operation,variableId}'$old$,
$new$jsonb_array_elements(world->'externalVariables') as vars(item) where vars.item->'id'=e#>'{operation,variableId}'$new$);

-- Keep the existing RPC signature for saved clients. Both entry points use
-- the same locking, safety, ownership and idempotency implementation.
do $migration$
declare definition text:=pg_get_functiondef('public.generate_agent_snapshot_phase3(uuid,uuid,boolean)'::regprocedure);
begin
  execute replace(definition,
    'generate_agent_snapshot_phase3(p_seed_context_id uuid, p_idempotency_key uuid, p_include_parallel_selves boolean DEFAULT true)',
    'generate_scene_agents(p_seed_context_id uuid, p_idempotency_key uuid, p_include_parallel_selves boolean, p_path_labels text[])');
end;
$migration$;

select pg_temp.revise_scene_writer('public.generate_scene_agents(uuid,uuid,boolean,text[])',
$old$if p_seed_context_id is null or p_idempotency_key is null or p_include_parallel_selves is null then$old$,
$new$if p_seed_context_id is null or p_idempotency_key is null or p_include_parallel_selves is null
    or (p_path_labels is not null and (cardinality(p_path_labels)>2
      or coalesce(array_ndims(p_path_labels),1)<>1
      or p_include_parallel_selves<>(cardinality(p_path_labels)>0)
      or exists(select 1 from unnest(p_path_labels) label where label is null or length(btrim(label)) not between 1 and 100))) then$new$);

select pg_temp.revise_scene_writer('public.generate_scene_agents(uuid,uuid,boolean,text[])',
$old$status, simulation_track, submitted_at, frozen_at$old$,
$new$status, simulation_track, scenario_type, submitted_at, frozen_at$new$);

select pg_temp.revise_scene_writer('public.generate_scene_agents(uuid,uuid,boolean,text[])',
$old$  select seed_context_id, request_hash, snapshot_id, agent_ids$old$,
$new$  if p_path_labels is not null then
    v_hash := encode(digest(convert_to(v_hash||to_jsonb(p_path_labels)::text,'UTF8'),'sha256'),'hex');
  end if;
  select seed_context_id, request_hash, snapshot_id, agent_ids$new$);

select pg_temp.revise_scene_writer('public.generate_scene_agents(uuid,uuid,boolean,text[])',
$old$for v_variant in 1..2 loop$old$,
$new$for v_variant in 1..coalesce(cardinality(p_path_labels),2) loop$new$);

select pg_temp.revise_scene_writer('public.generate_scene_agents(uuid,uuid,boolean,text[])',
$old$case when v_variant = 1 then 'Cautious self' else 'Decisive self' end$old$,
$new$case when p_path_labels is not null then p_path_labels[v_variant] when v_seed.scenario_type='open_situation' then '备选做法 '||v_variant else case when v_variant = 1 then 'Cautious self' else 'Decisive self' end end$new$);

select pg_temp.revise_scene_writer('public.generate_scene_agents(uuid,uuid,boolean,text[])',
$old$case when v_variant = 1 then 'cautious' else 'decisive' end$old$,
$new$case when p_path_labels is not null or v_seed.scenario_type='open_situation' then null when v_variant = 1 then 'cautious' else 'decisive' end$new$);

revoke all on function public.generate_scene_agents(uuid,uuid,boolean,text[]) from public, anon;
grant execute on function public.generate_scene_agents(uuid,uuid,boolean,text[]) to authenticated, service_role;

create or replace function public.generate_agent_snapshot_phase3(p_seed_context_id uuid, p_idempotency_key uuid, p_include_parallel_selves boolean default true)
returns table(idempotent boolean, snapshot jsonb, agents jsonb)
language plpgsql security invoker set search_path=public, extensions as $$
begin
  return query select * from public.generate_scene_agents(p_seed_context_id,p_idempotency_key,p_include_parallel_selves,null);
end; $$;

notify pgrst, 'reload schema';

select pg_temp.revise_scene_writer('public.generate_relation_graph_phase3(uuid,uuid)',
$old$    select jsonb_agg(distinct ref order by ref) into v_evidence$old$,
$new$    -- This edge records participation only. Reserve the legacy numeric
    -- fields at zero until a relationship is actually modelled.
    if v_relationship='participant' then
      v_confidence:=0;
      select jsonb_object_agg(key,0) into v_weights from jsonb_object_keys(v_weights) as keys(key);
    end if;
    select jsonb_agg(distinct ref order by ref) into v_evidence$new$);

commit;
