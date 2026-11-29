-- Complete the small SQL test bundles with the clock and snapshot bindings used
-- by today's persistence contract. The runtime suite tests the full Core artifacts.
create function pg_temp.with_forecast_lock(bundle jsonb) returns jsonb
language plpgsql security invoker as $$
declare
  input jsonb := bundle->'inputSnapshot';
  timing jsonb := bundle->'forecastTiming';
  analysis jsonb := jsonb_build_object('trajectories', jsonb_build_array(
    jsonb_build_object('trajectorySeed', input->'deterministicSeed', 'steps', bundle->'events')));
  ref jsonb := jsonb_build_object('version', 1, 'streamId', 'outcome_calibration_stream_v2_fixture_' || (input->>'deterministicSeed'));
  observation_window jsonb := jsonb_build_object('startAt', input->'startedAt',
    'horizonEnd', (input->>'startedAt')::timestamptz + make_interval(days => (input->>'horizonDays')::int));
  criteria jsonb := jsonb_build_object('version','formal-reality-criteria-v2','ownerId',input->'ownerId',
    'seedContextId',input->'seedContextId','pathKey','main','forecastLockReference',ref,
    'frozenAt',timing->'lockedAt','sourceFingerprint',encode(digest(input::text,'sha256'),'hex'),'targets','[]'::jsonb);
  lock_value jsonb;
begin
  lock_value := jsonb_build_object('lockedAt',timing->'lockedAt','forecastUnits',(
    select jsonb_agg(jsonb_build_object('claimId',c->'id','semantics',jsonb_build_object('evaluationWindow',observation_window)))
    from jsonb_array_elements(bundle->'claims') c),
    'sourceSnapshots',jsonb_build_object('run',jsonb_build_object('kind','batch','payload',analysis),
      'claimSet',jsonb_build_object('kind','batch','payload',analysis,'realityBoundary',bundle->'sourceBoundary'),
      'claims',bundle->'claims','report',bundle->'report'));
  return bundle || jsonb_build_object('trajectoryAnalysis',analysis,'forecastLockReference',ref,
    'frozenRealityCriteria',criteria || jsonb_build_object('criteriaFingerprint',encode(digest(criteria::text,'sha256'),'hex')),
    'forecastPersistenceHistory',jsonb_build_array(ref || jsonb_build_object('parentVersionId',null,
      'seedContextId',input->'seedContextId','persistedAt',timing->'generatedPersistedAt',
      'artifact',jsonb_build_object('kind','forecast_lock','value',lock_value))));
end;
$$;
