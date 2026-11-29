import type { SupabaseClient } from "@supabase/supabase-js";
import { digitalLifeInput, digitalLifeRules } from "@/lib/digital-life/test-fixtures";
import { buildFormalSandboxRunV2 } from "../runtime";
import { projectFormalSandboxResult } from "../result-projection.server";
import { outcomeTargets } from "./core-adapter";
import { readFormalOutcomes } from "./service.server";

/** Synthetic, non-Career fixture generated through the real runtime and read projection. Never an account adapter. */
export async function buildWatchpointTestFixture(kind: "response" | "resource_guard" = "response") {
  const source = digitalLifeInput(), rules = digitalLifeRules();
  source.agents[1].displayName = "学习同伴";
  source.edges[0].relationshipType = "共同学习关系";
  const input = kind === "response" ? { ...source, digitalLifeRules: { ...rules, strategies: [], actions: [rules.actions[0], rules.actions[1], { ...rules.actions[0], key: "rule-3", when: { kind: "after_rule", ruleKey: "rule-2" }, operation: { actionType: "allocate_resource", resourceKey: "resource-1", amount: 2 } }] } }
    : { ...source, realityProfileSnapshot: { ...source.realityProfileSnapshot, profile: { ...source.realityProfileSnapshot.profile, worldInputs: { ...source.realityProfileSnapshot.profile.worldInputs, resources: source.realityProfileSnapshot.profile.worldInputs.resources.map(resource => ({ ...resource, usePerTick: null })) } } }, digitalLifeRules: { ...rules, version: "digital-life-rules-v3", strategies: [], actions: [{ ...rules.actions[0], operation: { actionType: "allocate_resource", resourceKey: "resource-1", amount: 2 }, guard: { kind: "resource_balance", resourceKey: "resource-1", operator: "gte", value: 4 } }] } };
  const built = await buildFormalSandboxRunV2(input);
  if (!built.ok) throw new Error("watchpoint_fixture_failed");
  const target = outcomeTargets(built.bundle, "2026-10-20T04:00:00.000Z", true)[0];
  const known = target.conditions.map(condition => ({ key: condition.key, value: kind === "response" && condition.kind === "update_relation_signal" && condition.measurement === "operation" ? "neutral" : kind === "resource_guard" && condition.measurement === "resource_before" ? 3 : condition.expectedValue,
    ...(condition.requiresTime ? { occurred_at: `2026-10-${String(10 + condition.sequence).padStart(2, "0")}T04:00:00.000Z` } : {}) }));
  const request = { target_key: target.key, observed: "uncertain", evidence_summary: "本人记录共同学习的实际情况", uncertainty: "medium", confirmed_user_observation: true, idempotency_key: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", observations: known };
  const rows = [
    { request_payload: request, recorded_at: "2026-10-19T04:00:00.000Z", backtest_status: "not_observable", correction: null, criteria_comparison: { status: "unknown", differences: [target.conditions.find(condition => condition.kind === "update_relation_signal" || condition.measurement === "resource_before")!.key] } },
    { request_payload: { ...request, evidence_summary: "本人仍在核对这次记录", idempotency_key: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", observations: target.conditions.map(condition => ({ key: condition.key, value: null })) }, recorded_at: "2026-10-20T04:00:00.000Z", backtest_status: "not_observable", correction: null, criteria_comparison: { status: "unknown", differences: [] } },
  ];
  const client = { from: (table: string) => {
    const data = table === "simulations" ? { result_bundle: built.bundle } : table === "formal_forecast_locks" ? { history: built.bundle.forecastPersistenceHistory, stored_at: "2026-10-06T03:59:59.999Z", reality_criteria: built.bundle.frozenRealityCriteria } : rows;
    const query = { select: () => query, eq: () => query, order: () => query, maybeSingle: async () => ({ data, error: null }), then: (resolve: (value: unknown) => unknown) => Promise.resolve(resolve({ data, error: null })) };
    return query;
  } } as unknown as SupabaseClient;
  const projection = projectFormalSandboxResult(built.bundle);
  if (!projection) throw new Error("watchpoint_fixture_projection_failed");
  return { projection, outcomes: await readFormalOutcomes(client, source.ownerId, "cccccccc-cccc-4ccc-8ccc-cccccccccccc") };
}
