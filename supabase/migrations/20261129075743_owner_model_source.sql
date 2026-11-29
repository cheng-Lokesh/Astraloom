-- Bind drafts to owner-readable inputs while keeping the original invoker and row policies.
create or replace function public.digital_life_model_draft_source_v1()
returns jsonb language sql stable security invoker set search_path=public,extensions as $$
 with source as (
  select jsonb_build_object('seed_contexts',to_jsonb(s),'relation_graph_snapshots',to_jsonb(g),
   'agent_profile_snapshots',to_jsonb(a),
   'agent_profiles',(select jsonb_agg(to_jsonb(p) order by p.id) from (select id, user_id, seed_context_id, key_person_id, created_at, version, agent_type, display_name, relationship_to_user, source, confidence, evidence_refs, snapshot_id, safety_level from public.agent_profiles) p
     where p.user_id=auth.uid() and p.seed_context_id=s.id and p.snapshot_id=a.id),
   'relation_edges',(select jsonb_agg(to_jsonb(e) order by e.id) from (select id, user_id, from_agent_id, to_agent_id, created_at, version, relationship_type, weights, confidence, evidence_refs, graph_snapshot_id, agent_snapshot_id, seed_context_id, safety_level from public.relation_edges) e
     where e.user_id=auth.uid() and e.graph_snapshot_id=g.id and e.agent_snapshot_id=a.id),
   'reality_profiles',(select to_jsonb(p) from (select id, user_id, seed_context_id, life_climate_value, life_climate_classification, life_climate_evidence_summary, resources_value, resources_classification, resources_evidence_summary, constraints_value, constraints_classification, constraints_evidence_summary, revision, life_goals, core_values, life_themes, pressures, external_variables, world_model_inputs, life_model_domains from public.reality_profiles) p where p.user_id=auth.uid() and p.seed_context_id=s.id)) value
  from public.seed_contexts s
  join (select id, user_id, seed_context_id, agent_snapshot_id, created_at, version, graph_locked, locked_at, safety_level, error_code from public.relation_graph_snapshots) g on g.user_id=s.user_id and g.seed_context_id=s.id
  join (select id, user_id, seed_context_id, created_at, version, safety_level, error_code from public.agent_profile_snapshots) a on a.id=g.agent_snapshot_id and a.user_id=s.user_id and a.seed_context_id=s.id
  where auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous','false')<>'true'
   and s.user_id=auth.uid() and s.status='submitted' and s.submitted_at is not null and s.frozen_at is not null
   and s.simulation_track='crossroad'
   and s.id=(select id from public.seed_contexts where user_id=auth.uid() and status='submitted' and submitted_at is not null and frozen_at is not null order by submitted_at desc,id desc limit 1)
   and g.id=(select id from (select id, user_id, seed_context_id, agent_snapshot_id, created_at, version, graph_locked, locked_at, safety_level, error_code from public.relation_graph_snapshots) where user_id=auth.uid() and seed_context_id=s.id order by created_at desc,id desc limit 1)
   and g.graph_locked and g.locked_at is not null and g.safety_level in ('safe','caution') and a.safety_level in ('safe','caution')
 ) select value||jsonb_build_object('signature',encode(digest(convert_to(jsonb_build_object('version','digital-life-model-draft-source-v1','source',value)::text,'UTF8'),'sha256'),'hex')) from source;
$$;

-- Avoid ambiguity between the PL/pgSQL action and the source agent.
create or replace function public.formal_environment_rules_valid_v2(p_source jsonb,p_rules jsonb,p_horizon integer)
returns boolean language plpgsql immutable security invoker set search_path=public,pg_temp as $$
declare draft jsonb; a jsonb; variable jsonb; core_key text;
begin
 if p_rules->>'version' is distinct from 'digital-life-rules-v2' or public.formal_run_rules_valid(p_rules) is not true then return false; end if;
 -- The old semantic validator checks every common actor/path/trigger/resource rule unchanged.
 draft:=public.formal_environment_legacy_shape_v2(p_rules);
 draft:=jsonb_set(draft,'{actions}',coalesce((select jsonb_agg(jsonb_set(value,'{confirmedForSimulation}','false') order by ord) from jsonb_array_elements(draft->'actions') with ordinality t(value,ord)),'[]'));
 draft:=jsonb_set(draft,'{strategies}',coalesce((select jsonb_agg(jsonb_set(value,'{confirmedForSimulation}','false') order by ord) from jsonb_array_elements(draft->'strategies') with ordinality t(value,ord)),'[]'));
 if public.digital_life_model_draft_rules_valid_v1(p_source,draft,p_horizon) is not true then return false; end if;
 select 'person-'||ord::text into core_key from jsonb_array_elements(p_source->'agent_profiles') with ordinality t(agent,ord) where agent->>'agent_type'='user_core';
 for a in select value from jsonb_array_elements(p_rules->'actions') where value#>>'{operation,actionType}'='update_external_variable' loop
  select value into variable from jsonb_array_elements(public.digital_life_model_draft_safe_context_v2(p_source)#>'{modelContext,variables}') where value->'key'=a#>'{operation,variableKey}';
  if variable is null or a->>'actorKey' is distinct from (case when a->>'pathKey'='main' then core_key else a->>'pathKey' end)
   or variable->'value' is not distinct from a#>'{operation,value}' then return false; end if;
 end loop;
 return true;
exception when others then return false;
end; $$;
