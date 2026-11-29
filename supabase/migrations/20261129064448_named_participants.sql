-- Preserve explicitly listed people on the immutable submission. Older submissions keep their role-based extraction.
alter table public.seed_contexts add column participant_hints text[] not null default '{}' check (cardinality(participant_hints) <= 25);

create or replace function public.submit_seed_context_phase2(
  p_submission_key uuid,
  p_payload jsonb
)
returns table (
  seed_context_id uuid,
  version text,
  submitted_at timestamptz,
  frozen_at timestamptz,
  idempotent boolean
)
language plpgsql
security invoker
set search_path = public, extensions
as $$
declare
  v_user_id uuid := auth.uid();
  v_payload_hash text;
  v_existing public.seed_contexts%rowtype;
  v_consent_id uuid;
  v_seed_context_id uuid;
  v_now timestamptz;
begin
  if v_user_id is null then
    raise exception using errcode = 'P0001', message = 'authentication_required';
  end if;

  if p_submission_key is null
    or p_payload is null
    or p_payload->>'trackType' <> 'crossroad'
    or p_payload->>'timeWindow' not in ('30_days', '90_days')
    or coalesce((p_payload->>'privacyAck')::boolean, false) is not true
    or coalesce((p_payload->>'privacySafetyAck')::boolean, false) is not true
    or nullif(btrim(coalesce(p_payload->>'questionText', '')), '') is null
    or nullif(btrim(coalesce(p_payload->>'situationSummary', '')), '') is null
  then
    raise exception using errcode = 'P0001', message = 'invalid_submitted_seed_context';
  end if;

  if p_payload ? 'participantLabels' then
    if jsonb_typeof(p_payload->'participantLabels') <> 'array' then
      raise exception using errcode = 'P0001', message = 'invalid_submitted_seed_context';
    end if;
    if jsonb_array_length(p_payload->'participantLabels') > 25 or exists (
      select from jsonb_array_elements(p_payload->'participantLabels') as entry(label)
      where jsonb_typeof(label) <> 'string' or length(btrim(label #>> '{}')) not between 1 and 120
    ) then
      raise exception using errcode = 'P0001', message = 'invalid_submitted_seed_context';
    end if;
  end if;

  v_payload_hash := encode(
    digest(convert_to(p_payload::text, 'UTF8'), 'sha256'),
    'hex'
  );

  -- Shared with the required three-argument continuation overload.
  perform pg_advisory_xact_lock(hashtextextended('seed-context-submission:' || v_user_id::text, 0));

  -- The transaction-scoped lock prevents a second concurrent request from
  -- creating an orphan consent event before it observes the first submission.
  perform pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':' || p_submission_key::text, 0)
  );

  select * into v_existing
  from public.seed_contexts
  where user_id = v_user_id
    and submission_key = p_submission_key;

  if found then
    if v_existing.payload_hash <> v_payload_hash then
      raise exception using errcode = 'P0001', message = 'idempotency_key_content_conflict';
    end if;

    return query
    select v_existing.id, v_existing.version, v_existing.submitted_at, v_existing.frozen_at, true;
    return;
  end if;

  -- Acceptance clock is assigned after the owner/key locks, never transaction now().
  v_now := clock_timestamp();

  insert into public.consent_events (
    user_id,
    consent_type,
    status,
    source,
    metadata
  ) values (
    v_user_id,
    'seed_context_submission',
    'active',
    'track_a_confirm',
    jsonb_build_object('submission_key', p_submission_key::text, 'payload_hash', v_payload_hash)
  ) returning id into v_consent_id;

  insert into public.seed_contexts (
    user_id,
    version,
    simulation_track,
    scenario_type,
    user_question,
    time_horizon,
    tick_granularity,
    participant_hints,
    raw_context,
    decision_options,
    forbidden_actions,
    desired_output,
    safety_flags,
    status,
    trace_id,
    submission_key,
    payload_hash,
    submitted_at,
    frozen_at,
    consent_event_id
  ) values (
    v_user_id,
    'phase2-submitted-v1',
    'crossroad',
    'career_decision',
    btrim(p_payload->>'questionText'),
    (p_payload->>'timeWindow')::public.time_horizon,
    'weekly',
    array(select jsonb_array_elements_text(coalesce(p_payload->'participantLabels','[]'::jsonb))),
    btrim(p_payload->>'situationSummary'),
    jsonb_build_array(coalesce(p_payload->>'decisionOptions', '')),
    jsonb_build_array(coalesce(p_payload->>'forbiddenActions', '')),
    jsonb_build_object('text', coalesce(p_payload->>'desiredOutput', '')),
    jsonb_build_array(coalesce(p_payload->>'safetyBoundaries', ''), coalesce(p_payload->>'worries', '')),
    'submitted',
    gen_random_uuid()::text,
    p_submission_key,
    v_payload_hash,
    v_now,
    v_now,
    v_consent_id
  ) returning id into v_seed_context_id;

  return query
  select v_seed_context_id, 'phase2-submitted-v1'::text, v_now, v_now, false;
end;
$$;

revoke all on function public.submit_seed_context_phase2(uuid, jsonb) from public;
grant execute on function public.submit_seed_context_phase2(uuid, jsonb) to authenticated;

create or replace function public.extract_key_people_phase3(
  p_seed_context_id uuid,
  p_idempotency_key uuid
)
returns table (idempotent boolean, people jsonb)
language plpgsql
security invoker
set search_path = public, extensions
as $$
declare
  v_user_id uuid := auth.uid();
  v_seed public.seed_contexts%rowtype;
  v_receipt record;
  v_context text;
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

  -- Free-text descriptions only trigger known roles. User-listed labels retain their identity.
  v_context := lower(concat_ws(
    E'\n',
    v_seed.user_question,
    v_seed.raw_context,
    v_seed.decision_options::text,
    v_seed.forbidden_actions::text,
    v_seed.desired_output::text,
    v_seed.safety_flags::text
  ));

  for v_candidate in
    with catalog as (
      select * from (values
      (1, 'Current manager', 'boss', 'authority', 78::numeric,
        jsonb_build_array('Recent commitment', 'Verifiable timing', 'Resource control scope'),
        '(current manager|my manager|manager|boss|team lead|supervisor|' ||
          U&'\4E0A\7EA7|\8001\677F|\9886\5BFC|\7ECF\7406|\4E3B\7BA1' || ')'),
      (2, 'Recruiter', 'opportunity_source', 'opportunity', 76::numeric,
        jsonb_build_array('Offer conditions', 'Decision deadline', 'Uncertain factors'),
        '(recruiter|hiring manager|human resources|new role|new company|offer|' ||
          U&'\62DB\8058|\730E\5934|\4EBA\529B|\9762\8BD5\5B98|\65B0\516C\53F8' || ')'),
      (3, 'Trusted colleague', 'colleague', 'support', 72::numeric,
        jsonb_build_array('Stance', 'Information gap', 'Influence scope'),
        '(trusted colleague|colleague|teammate|team member|coworker|' ||
          U&'\540C\4E8B|\961F\53CB|\56E2\961F\6210\5458' || ')'),
      (4, 'Partner or family', 'family_or_partner', 'emotional', 72::numeric,
        jsonb_build_array('Acceptable boundary', 'Practical pressure', 'Support condition'),
        '(spouse|life partner|romantic partner|family|wife|husband|parent|' ||
          U&'\4F34\4FA3|\5BB6\4EBA|\59BB\5B50|\4E08\592B|\914D\5076|\7236\6BCD' || ')'),
      (5, 'Collaborator', 'partner', 'resource', 70::numeric,
        jsonb_build_array('Benefit boundary', 'Resource input', 'Exit condition'),
        '(cofounder|co-founder|collaborator|business partner|client|investor|' ||
          U&'\5408\4F19\4EBA|\5408\4F5C\65B9|\8054\5408\521B\59CB\4EBA|\5BA2\6237|\6295\8D44\4EBA' || ')'),
      (6, 'Competitor', 'competitor', 'conflict', 68::numeric,
        jsonb_build_array('Competing resource', 'Recent action', 'Information source'),
        '(competitor|rival|' ||
          U&'\7ADE\4E89\8005|\7ADE\4E89\5BF9\624B|\5BF9\624B' || ')'),
      (7, 'Advisor', 'advisor', 'support', 72::numeric,
        jsonb_build_array('Advice stance', 'Trustworthy basis', 'Available resource'),
        '(mentor|advisor|coach|' ||
          U&'\5BFC\5E08|\987E\95EE|\6559\7EC3|\524D\8F88' || ')')
    ) as role_catalog(
      ordinal,
      display_name,
      relationship_to_user,
      role_type,
      confidence,
      missing_fields,
      match_pattern
    )
    ), listed as (
      select btrim(label) as name, min(position) as position
      from unnest(v_seed.participant_hints) with ordinality as entries(label, position)
      where length(btrim(label)) between 1 and 120
      group by btrim(label)
    ), labels as (
      select name, position from listed
      union all
      -- Only recognize explicit, distinguishable role titles in free prose.
      -- Do not turn arbitrary background text into a person's name.
      select title, 100 + ord from unnest(array[
        '直属主管','项目主管','部门主管','业务主管','技术主管','现任主管','前任主管','主管甲','主管乙'
      ]) with ordinality as titles(title, ord)
      where strpos(v_context, title) > 0
        and not exists (select from listed where strpos(name, title) > 0)
    ), candidates as (
      select labels.position, labels.name as display_name,
        coalesce(matched.relationship_to_user, '本人提供的参与者') as relationship_to_user,
        coalesce(matched.role_type, 'participant') as role_type,
        75::numeric as confidence, '[]'::jsonb as missing_fields, 'key_people_text' as source
      from labels left join lateral (
        select * from catalog where lower(labels.name) ~ match_pattern order by ordinal limit 1
      ) matched on true
      union all
      select 10000 + ordinal, display_name, relationship_to_user, role_type, confidence, missing_fields, 'seed_context_text'
      from catalog where v_context ~ match_pattern
        and not exists (select from labels where lower(labels.name) ~ match_pattern)
    )
    select jsonb_build_object(
      'display_name', display_name, 'relationship_to_user', relationship_to_user,
      'role_type', role_type, 'confidence', confidence,
      'known_evidence', jsonb_build_array('Derived from the submitted Seed context.'),
      'missing_fields', missing_fields, 'source', source
    ) from candidates order by position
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
$$;

