begin;
create schema if not exists astraloom_private;
revoke all on schema astraloom_private from public, anon, authenticated;

-- Allow only nested deletes for the exact account currently being erased by the private trigger.
-- All ordinary deletes, including service-role deletes, keep the original immutable guards.

drop trigger claims_m1_immutable_guard on public.claims;
create trigger claims_m1_immutable_guard before update on public.claims
  for each row execute function public.formal_run_artifact_m1_immutable_guard();
create trigger claims_m1_immutable_guard_delete before delete on public.claims
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.formal_run_artifact_m1_immutable_guard();

drop trigger digital_life_model_draft_guard on public.digital_life_model_drafts;
create trigger digital_life_model_draft_guard before insert or update on public.digital_life_model_drafts
  for each row execute function public.digital_life_model_draft_guard_v1();
create trigger digital_life_model_draft_guard_delete before delete on public.digital_life_model_drafts
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.digital_life_model_draft_guard_v1();

drop trigger event_logs_m1_immutable_guard on public.event_logs;
create trigger event_logs_m1_immutable_guard before update on public.event_logs
  for each row execute function public.formal_run_artifact_m1_immutable_guard();
create trigger event_logs_m1_immutable_guard_delete before delete on public.event_logs
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.formal_run_artifact_m1_immutable_guard();

drop trigger feedback_logs_m1_immutable_guard on public.feedback_logs;
create trigger feedback_logs_m1_immutable_guard before update on public.feedback_logs
  for each row execute function public.feedback_logs_m1_immutable_guard();
create trigger feedback_logs_m1_immutable_guard_delete before delete on public.feedback_logs
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.feedback_logs_m1_immutable_guard();

drop trigger feedback_logs_m2_immutable_guard on public.feedback_logs;
create trigger feedback_logs_m2_immutable_guard before update on public.feedback_logs
  for each row execute function public.feedback_logs_m2_immutable_guard();
create trigger feedback_logs_m2_immutable_guard_delete before delete on public.feedback_logs
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.feedback_logs_m2_immutable_guard();

drop trigger formal_locks_immutable on public.formal_forecast_locks;
create trigger formal_locks_immutable before update on public.formal_forecast_locks
  for each row execute function public.formal_outcome_immutable();
create trigger formal_locks_immutable_delete before delete on public.formal_forecast_locks
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.formal_outcome_immutable();

drop trigger formal_outcomes_immutable on public.formal_outcome_observations;
create trigger formal_outcomes_immutable before update on public.formal_outcome_observations
  for each row execute function public.formal_outcome_immutable();
create trigger formal_outcomes_immutable_delete before delete on public.formal_outcome_observations
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.formal_outcome_immutable();

drop trigger generation_jobs_formal_guard on public.generation_jobs;
create trigger generation_jobs_formal_guard before insert or update on public.generation_jobs
  for each row execute function public.formal_run_reservation_guard();
create trigger generation_jobs_formal_guard_delete before delete on public.generation_jobs
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.formal_run_reservation_guard();

drop trigger life_climate_b3_intents_immutable on public.life_climate_b3_intents;
create trigger life_climate_b3_intents_immutable before update on public.life_climate_b3_intents
  for each row execute function public.life_climate_b3_immutable();
create trigger life_climate_b3_intents_immutable_delete before delete on public.life_climate_b3_intents
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.life_climate_b3_immutable();

drop trigger life_climate_b3_receipts_immutable on public.life_climate_b3_receipts;
create trigger life_climate_b3_receipts_immutable before update on public.life_climate_b3_receipts
  for each row execute function public.life_climate_b3_immutable();
create trigger life_climate_b3_receipts_immutable_delete before delete on public.life_climate_b3_receipts
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.life_climate_b3_immutable();

drop trigger reports_m1_immutable_guard on public.reports;
create trigger reports_m1_immutable_guard before update on public.reports
  for each row execute function public.formal_run_artifact_m1_immutable_guard();
create trigger reports_m1_immutable_guard_delete before delete on public.reports
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.formal_run_artifact_m1_immutable_guard();

drop trigger simulation_ticks_m1_immutable_guard on public.simulation_ticks;
create trigger simulation_ticks_m1_immutable_guard before update on public.simulation_ticks
  for each row execute function public.formal_run_artifact_m1_immutable_guard();
create trigger simulation_ticks_m1_immutable_guard_delete before delete on public.simulation_ticks
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.formal_run_artifact_m1_immutable_guard();

drop trigger simulations_m1_immutable_guard on public.simulations;
create trigger simulations_m1_immutable_guard before update on public.simulations
  for each row execute function public.simulations_m1_immutable_guard();
create trigger simulations_m1_immutable_guard_delete before delete on public.simulations
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.simulations_m1_immutable_guard();

drop trigger symbolic_birth_sources_immutable on public.symbolic_birth_sources;
create trigger symbolic_birth_sources_immutable before update on public.symbolic_birth_sources
  for each row execute function public.guard_symbolic_history_v1();
create trigger symbolic_birth_sources_immutable_delete before delete on public.symbolic_birth_sources
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.guard_symbolic_history_v1();

drop trigger symbolic_lens_snapshots_immutable on public.symbolic_lens_snapshots;
create trigger symbolic_lens_snapshots_immutable before update on public.symbolic_lens_snapshots
  for each row execute function public.guard_symbolic_history_v1();
create trigger symbolic_lens_snapshots_immutable_delete before delete on public.symbolic_lens_snapshots
  for each row when (current_user <> 'postgres' or pg_trigger_depth() = 0
    or old.user_id::text is distinct from current_setting('astraloom.erasing_owner', true))
  execute function public.guard_symbolic_history_v1();

create function astraloom_private.erase_account_rows() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
begin
  perform set_config('astraloom.erasing_owner', old.id::text, true);
  delete from public.workspace_shared_snapshots where user_id = old.id;
  delete from public.workspace_evidence where user_id = old.id;
  delete from public.life_climate_b3_receipts where user_id = old.id;
  delete from public.life_climate_b3_intents where user_id = old.id;
  delete from public.formal_outcome_observations where user_id = old.id;
  delete from public.formal_forecast_locks where user_id = old.id;
  delete from public.digital_life_model_drafts where user_id = old.id;
  delete from public.generation_jobs where user_id = old.id;
  delete from public.simulation_run_idempotency_receipts where user_id = old.id;
  delete from public.symbolic_lens_preferences where user_id = old.id;
  delete from public.symbolic_lens_snapshots where user_id = old.id;
  delete from public.symbolic_birth_sources where user_id = old.id;
  delete from public.feedback_logs where user_id = old.id;
  delete from public.reports where user_id = old.id;
  delete from public.claims where user_id = old.id;
  delete from public.event_logs where user_id = old.id;
  delete from public.simulation_ticks where user_id = old.id;
  delete from public.simulations where user_id = old.id;
  delete from public.relation_graph_idempotency_receipts where user_id = old.id;
  delete from public.relation_edges where user_id = old.id;
  delete from public.relation_graph_snapshots where user_id = old.id;
  delete from public.agent_snapshot_idempotency_receipts where user_id = old.id;
  delete from public.agent_profiles where user_id = old.id;
  delete from public.agent_profile_snapshots where user_id = old.id;
  delete from public.key_people_idempotency_receipts where user_id = old.id;
  delete from public.key_people where user_id = old.id;
  delete from public.life_climate_runs where user_id = old.id;
  delete from public.reality_profiles where user_id = old.id;
  delete from public.seed_contexts where user_id = old.id;
  delete from public.audit_events where user_id = old.id;
  perform set_config('astraloom.erasing_owner', '', true);
  return old;
end; $$;
alter function astraloom_private.erase_account_rows() owner to postgres;
revoke all on function astraloom_private.erase_account_rows() from public, anon, authenticated, service_role;
create trigger erase_astraloom_account_rows before delete on auth.users
  for each row execute function astraloom_private.erase_account_rows();
commit;
