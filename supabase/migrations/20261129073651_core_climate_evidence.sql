create or replace function public.life_climate_b3_bundle_valid(source jsonb,request jsonb,bundle jsonb) returns boolean
language plpgsql immutable security invoker set search_path = '' as $$
declare event jsonb; claim jsonb; ref jsonb; path_ids jsonb; event_ids jsonb; claim_ids jsonb; path jsonb; n integer; declared_rule jsonb; stage_item jsonb; stage_number integer;
begin
  if not public.life_climate_b3_keys(bundle,array['version','horizon','periodUnit','profileRevision','sourceContext','sourceSnapshot','requestSnapshot','paths','events','claims','comparisons','report','symbolicAttachment']) then return false; end if;
  if bundle->'requestSnapshot' is distinct from request or bundle->>'version' is distinct from 'life-climate-b3-v1'
    or bundle->'horizon' is distinct from request->'horizon' or bundle->'periodUnit' is distinct from request->'periodUnit'
    or bundle->'profileRevision' is distinct from request->'profileRevision' or bundle->'sourceContext' is distinct from request->'sourceContext'
    or not public.life_climate_b3_keys(bundle->'sourceSnapshot',array['version','view','sourceContext','binding','symbolic'])
    or ((bundle->'sourceSnapshot')-'symbolic') is distinct from (source-'symbolic') then return false; end if;
  if request#>'{symbolic,enabled}'='false'::jsonb then
    if bundle#>'{sourceSnapshot,symbolic}' is distinct from 'null'::jsonb or bundle->'symbolicAttachment' is distinct from 'null'::jsonb then return false; end if;
  else
    if bundle#>'{sourceSnapshot,symbolic}' is distinct from bundle->'symbolicAttachment'
      or bundle#>>'{symbolicAttachment,sourceContext}' is distinct from request#>>'{symbolic,sourceContext}'
      or bundle#>>'{symbolicAttachment,sourceContext}' is distinct from public.life_climate_b3_hash((bundle->'symbolicAttachment')-'sourceContext') then return false; end if;
  end if;
  if jsonb_typeof(bundle->'paths') is distinct from 'array' or jsonb_typeof(bundle->'events') is distinct from 'array'
    or jsonb_typeof(bundle->'claims') is distinct from 'array' or jsonb_typeof(bundle->'comparisons') is distinct from 'array' then return false; end if;
  if jsonb_array_length(bundle->'paths') not between 3 and 4 or jsonb_array_length(bundle->'events')>768 or jsonb_array_length(bundle->'claims')>768 then return false; end if;
  n:=case request->>'horizon' when '1_year' then 4 when '3_years' then 3 when '5_years' then 5 end;
  path_ids:='[]'::jsonb; event_ids:='[]'::jsonb; claim_ids:='[]'::jsonb;
  for path in select value from jsonb_array_elements(bundle->'paths') as item(value) loop
    if not public.life_climate_b3_keys(path,array['id','label','basis','stages']) or jsonb_typeof(path->'stages') is distinct from 'array' then return false; end if;
    if jsonb_array_length(path->'stages')<>n then return false; end if;
    stage_number:=0;
    for stage_item in select value from jsonb_array_elements(path->'stages') as item(value) loop
      stage_number:=stage_number+1;
      if not public.life_climate_b3_keys(stage_item,array['stageIndex','label','lifeModelDomains','contextStates','constraints','obligations','resources','investments','transitions'])
        or stage_item->'stageIndex' is distinct from to_jsonb(stage_number) then return false; end if;
    end loop;
    path_ids:=path_ids||jsonb_build_array(path->'id');
  end loop;
  if path_ids->>0 is distinct from 'baseline' or public.life_climate_b3_exact_ids(path_ids,request#>'{confirmation,pathIds}') is distinct from true then return false; end if;
  for event in select value from jsonb_array_elements(bundle->'events') as item(value) loop
    if not public.life_climate_b3_keys(event,array['id','kind','pathId','stageIndex','sequence','ruleId','summary','sourceRefs','assumptionRefs','before','after','causalEventIds'])
      or coalesce(event->>'id','') !~ '^[a-f0-9]{64}$' or not (path_ids @> jsonb_build_array(event->'pathId'))
      or jsonb_typeof(event->'causalEventIds') is distinct from 'array' or jsonb_typeof(event->'sourceRefs') is distinct from 'array'
      or jsonb_typeof(event->'assumptionRefs') is distinct from 'array'
      or jsonb_typeof(event->'stageIndex') is distinct from 'number' or coalesce(event->>'stageIndex','') !~ '^[1-5]$'
      or jsonb_typeof(event->'sequence') is distinct from 'number' or coalesce(event->>'sequence','') !~ '^[1-9][0-9]{0,2}$' then return false; end if;
    if (event->>'stageIndex')::integer>n or (event->>'sequence')::integer>768 then return false; end if;
    select value into declared_rule from (
      select value from jsonb_array_elements(request#>'{model,commonRules}') as rule(value)
      union all select rule.value from jsonb_array_elements(request#>'{model,alternatives}') as candidate(value)
        cross join lateral jsonb_array_elements(candidate.value->'rules') as rule(value) where candidate.value->'id'=event->'pathId'
    ) as candidates where value->'id'=event->'ruleId';
    if declared_rule is null or not (declared_rule->'stages' @> jsonb_build_array(event->'stageIndex'))
      or not (event->'assumptionRefs' @> (declared_rule->'assumptionRefs'))
      or not (event->'sourceRefs' @> (declared_rule->'sourceRefs')) then return false; end if;
    for ref in select value from jsonb_array_elements(event->'sourceRefs') as item(value) loop
      if public.life_climate_b3_source_ref_valid(source,ref#>>'{}') is distinct from true then return false; end if;
    end loop;
    for ref in select value from jsonb_array_elements(event->'assumptionRefs') as item(value) loop
      if not exists(select 1 from jsonb_array_elements(request#>'{model,assumptions}') as declared(value) where value->'id'=ref) then return false; end if;
    end loop;
    for ref in select value from jsonb_array_elements(event->'causalEventIds') as item(value) loop
      if not (event_ids @> jsonb_build_array(ref)) or not exists (
        select 1 from jsonb_array_elements(bundle->'events') as prior(value)
        where value->'id'=ref and value->'pathId'=event->'pathId'
          and (value->>'stageIndex')::integer <= (event->>'stageIndex')::integer
          and (value->>'sequence')::integer < (event->>'sequence')::integer
      ) then return false; end if;
    end loop;
    event_ids:=event_ids||jsonb_build_array(event->'id');
  end loop;
  if (select count(distinct value) from jsonb_array_elements(event_ids) as item(value))<>jsonb_array_length(event_ids) then return false; end if;
  for claim in select value from jsonb_array_elements(bundle->'claims') as item(value) loop
    if not public.life_climate_b3_keys(claim,array['id','type','pathId','summary','uncertainty','evidenceEventIds','sourceRefs','assumptionRefs'])
      or coalesce(claim->>'id','') !~ '^[a-f0-9]{64}$' or not (path_ids @> jsonb_build_array(claim->'pathId'))
      or jsonb_typeof(claim->'evidenceEventIds') is distinct from 'array' then return false; end if;
    if jsonb_array_length(claim->'evidenceEventIds')=0 then return false; end if;
    for ref in select value from jsonb_array_elements(claim->'evidenceEventIds') as item(value) loop
      if not exists(select 1 from jsonb_array_elements(bundle->'events') as item(value) where value->'id'=ref and value->'pathId'=claim->'pathId'
        and value->'sourceRefs'=claim->'sourceRefs' and value->'assumptionRefs'=claim->'assumptionRefs') then return false; end if;
    end loop;
    claim_ids:=claim_ids||jsonb_build_array(claim->'id');
  end loop;
  if not public.life_climate_b3_keys(bundle->'report',array['mode','headline','summary','limitations','claimIds','includesExactDates','claimsUseEventEvidence'])
    or bundle#>>'{report,mode}' is distinct from 'conditional_long_horizon_structure'
    or bundle#>'{report,includesExactDates}' is distinct from 'false'::jsonb
    or bundle#>'{report,claimsUseEventEvidence}' is distinct from 'true'::jsonb then return false; end if;
  return public.life_climate_b3_exact_ids(bundle#>'{report,claimIds}',claim_ids);
exception when others then return false;
end $$;
