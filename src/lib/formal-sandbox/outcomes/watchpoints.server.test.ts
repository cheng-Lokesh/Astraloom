import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, expect, it } from "vitest";
import { digitalLifeInput, digitalLifeRules } from "@/lib/digital-life/test-fixtures";
import { buildFormalSandboxRunV2 } from "../runtime";
import { readFormalOutcomes } from "./service.server";
import { outcomeTargets, buildFrozenRealityCriteriaV1 } from "./core-adapter";

type WatchpointRead = {
  items: Array<{ key: string; targetKey: string; kind: string; premise: unknown; simulation: { sampleKey: string; stepKey: string; supportingClaimKeys: string[] } }>;
  reviews: Array<{ items: Array<{ assessmentKind: string; status: string }> }>;
};

type Built = Extract<Awaited<ReturnType<typeof buildFormalSandboxRunV2>>, { ok: true }>;
let built: Built;
let guarded: Built;
let interleaved: Built;
beforeAll(async () => {
  const rules = digitalLifeRules();
  const result = await buildFormalSandboxRunV2({ ...digitalLifeInput(), digitalLifeRules: { ...rules, strategies: [], actions: [rules.actions[0], rules.actions[1], { ...rules.actions[0], key: "rule-3", when: { kind: "after_rule", ruleKey: "rule-2" }, operation: { actionType: "allocate_resource", resourceKey: "resource-1", amount: 2 } }] } });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("fixture failed");
  built = result;
  const source = digitalLifeInput();
  const guardedResult = await buildFormalSandboxRunV2({ ...source, realityProfileSnapshot: { ...source.realityProfileSnapshot, profile: { ...source.realityProfileSnapshot.profile, worldInputs: { ...source.realityProfileSnapshot.profile.worldInputs, resources: source.realityProfileSnapshot.profile.worldInputs.resources.map(resource => ({ ...resource, usePerTick: null })) } } }, digitalLifeRules: { ...rules, version: "digital-life-rules-v3", strategies: [], actions: [{ ...rules.actions[0], key: "rule-1", operation: { actionType: "allocate_resource", resourceKey: "resource-1", amount: 2 }, guard: { kind: "resource_balance", resourceKey: "resource-1", operator: "gte", value: 4 } }] } });
  expect(guardedResult.ok).toBe(true);
  if (!guardedResult.ok) throw new Error("guard fixture failed");
  guarded = guardedResult;
  const base = rules.actions[0];
  const long = await buildFormalSandboxRunV2({ ...source, horizonDays: 90, realityProfileSnapshot: { ...source.realityProfileSnapshot, profile: { ...source.realityProfileSnapshot.profile, worldInputs: { ...source.realityProfileSnapshot.profile.worldInputs, resources: source.realityProfileSnapshot.profile.worldInputs.resources.map(resource => ({ ...resource, usePerTick: null })) } } }, digitalLifeRules: { ...rules, strategies: [], actions: [
    { ...base, key: "rule-1", when: { kind: "at_tick", tickIndex: 0 } },
    { ...base, key: "rule-2", when: { kind: "at_tick", tickIndex: 1 }, operation: { actionType: "request_information", targetPersonKey: "person-2", question: "另一次共同学习安排" } },
    { ...base, key: "rule-3", actorKey: "person-2", when: { kind: "after_rule", ruleKey: "rule-1" }, operation: { actionType: "update_relation_signal", relationKey: "relation-1", signal: "positive" } },
    { ...base, key: "rule-4", actorKey: "person-2", when: { kind: "after_rule", ruleKey: "rule-2" }, operation: { actionType: "update_relation_signal", relationKey: "relation-1", signal: "neutral" } },
    { ...base, key: "rule-5", when: { kind: "after_rule", ruleKey: "rule-3" }, operation: { actionType: "allocate_resource", resourceKey: "resource-1", amount: 2 } },
  ] } });
  expect(long.ok).toBe(true);
  if (!long.ok) throw new Error("interleaved fixture failed");
  interleaved = long;
}, 60_000);

function observation(bundle: Built["bundle"], change: Partial<Record<string, { value: unknown; occurred_at?: string }>> = {}) {
  const target = outcomeTargets(bundle, "2026-10-25T04:00:00.000Z", true)[0];
  return { request_payload: { target_key: target.key, observed: "uncertain", evidence_summary: "本人记录共同学习的实际情况", uncertainty: "medium", confirmed_user_observation: true, idempotency_key: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", observations: target.conditions.map(condition => ({ key: condition.key, value: condition.expectedValue, ...(condition.requiresTime ? { occurred_at: `2026-10-${String(10 + condition.sequence).padStart(2, "0")}T04:00:00.000Z` } : {}), ...change[condition.key] })) }, recorded_at: "2026-10-25T04:00:00.000Z", backtest_status: "not_observable", correction: null, criteria_comparison: { status: "unknown", differences: [] } };
}
async function watchpoints(bundle = built.bundle, rows: unknown[] = []) {
  return (await readFormalOutcomes(reader(bundle, rows), digitalLifeInput().ownerId, "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb") as unknown as { watchpoints: WatchpointRead }).watchpoints;
}

it("binds each watchpoint to its exact representative trajectory and preserves the original frozen source", async () => {
  const original = JSON.stringify(built.bundle), projected = await watchpoints();
  for (const point of projected.items) {
    const frozen = built.bundle.frozenRealityCriteria.targets.find(target => target.targetKey === point.targetKey)!;
    const sampleIndex = built.bundle.trajectoryAnalysis.trajectories.findIndex(sample => sample.trajectoryId === frozen.binding.trajectoryId && sample.trajectorySeed === frozen.binding.trajectorySeed);
    expect(point.simulation.sampleKey).toBe(`sample-${sampleIndex + 1}`);
    expect(frozen.review.stepKeys).toContain(point.simulation.stepKey);
    expect(point.simulation.supportingClaimKeys).toContain(`claim-${Number(point.targetKey.slice(7))}`);
  }
  expect(JSON.stringify(built.bundle)).toBe(original);
  expect(JSON.stringify(projected)).not.toMatch(/world_event_v2_|trajectory_v2_|11111111-1111/);
});

it("reviews a neutral directly visible reply only inside the chosen receipt while the aggregate remains unknown", async () => {
  const target = outcomeTargets(built.bundle, "2026-10-25T04:00:00.000Z", true)[0];
  const response = target.conditions.find(condition => condition.kind === "update_relation_signal" && condition.measurement === "operation")!;
  const row = observation(built.bundle, { [response.key]: { value: "neutral", occurred_at: "2026-10-12T04:00:00.000Z" } });
  const points = await watchpoints(built.bundle, [row]);
  const responsePoint = points.items.find(point => point.kind === "visible_response")!;
  expect(responsePoint.premise).toMatchObject({ kind: "response_assumption", conditionKey: response.key, expectedSignal: "positive" });
  expect(points.reviews[0]).toMatchObject({ observationKey: "observation-1", items: expect.arrayContaining([expect.objectContaining({ watchpointKey: responsePoint.key, assessmentKind: "response_assumption", status: "needs_review", reason: "visible_response_differs", affectedStepKeys: [points.items.find(point => point.targetKey === target.key && point.kind === "self_resource")!.simulation.stepKey] })]) });
  expect(row.criteria_comparison.status).toBe("unknown");
});

it("never fills a newer incomplete receipt using older scope, request or direct-source confirmations", async () => {
  const target = outcomeTargets(built.bundle, "2026-10-25T04:00:00.000Z", true)[0];
  const response = target.conditions.find(condition => condition.kind === "update_relation_signal" && condition.measurement === "operation")!;
  const old = observation(built.bundle);
  const newer = observation(built.bundle);
  newer.request_payload.observations = newer.request_payload.observations.map(item => ({ key: item.key, value: item.key === response.key ? "neutral" : null, ...(item.key === response.key ? { occurred_at: "2026-10-12T04:00:00.000Z" } : {}) }));
  const points = await watchpoints(built.bundle, [old, newer]);
  expect(points.reviews[0].items.find(item => item.assessmentKind === "response_assumption")?.status).toBe("consistent");
  expect(points.reviews[1].items.find(item => item.assessmentKind === "response_assumption")?.status).toBe("unknown");
});

it("uses an independent same-unit resource-before quantity at exactly the actual action start for a frozen guard", async () => {
  const target = outcomeTargets(guarded.bundle, "2026-10-25T04:00:00.000Z", true)[0];
  const before = target.conditions.find(condition => condition.measurement === "resource_before")!;
  const row = observation(guarded.bundle, { [before.key]: { value: 3, occurred_at: "2026-10-11T04:00:00.000Z" } });
  const points = await watchpoints(guarded.bundle, [row]);
  expect(points.items[0].premise).toMatchObject({ kind: "resource_balance", comparison: "gte", threshold: 4, unit: "小时" });
  expect(points.reviews[0].items).toContainEqual(expect.objectContaining({ assessmentKind: "resource_guard", status: "needs_review", reason: "resource_guard_not_satisfied" }));
});

it.each(["later_before", "after_only", "scope_unknown"])("leaves the resource guard unknown for %s", async kind => {
  const target = outcomeTargets(guarded.bundle, "2026-10-25T04:00:00.000Z", true)[0];
  const before = target.conditions.find(condition => condition.measurement === "resource_before")!;
  const scope = target.conditions.find(condition => condition.measurement === "resource_scope")!;
  const row = observation(guarded.bundle, { [before.key]: kind === "after_only" ? { value: null } : { value: 3, occurred_at: kind === "later_before" ? "2026-10-12T04:00:00.000Z" : "2026-10-11T04:00:00.000Z" }, ...(kind === "scope_unknown" ? { [scope.key]: { value: null } } : {}) });
  const points = await watchpoints(guarded.bundle, [row]);
  expect(points.reviews[0].items.find(item => item.assessmentKind === "resource_guard")?.status).toBe("unknown");
});

it("preserves legacy standards and marks their watchpoints unsupported without inventing representative mappings", async () => {
  const legacy = { ...guarded.bundle, frozenRealityCriteria: buildFrozenRealityCriteriaV1(guarded.bundle) };
  const points = await watchpoints(legacy as unknown as Built["bundle"]);
  expect(points).toMatchObject({ status: "unsupported", items: [], coverageLimitations: ["legacy_criteria_unsupported"] });
});

it("rejects a damaged representative binding instead of silently degrading it", async () => {
  const damaged = structuredClone(built.bundle);
  damaged.frozenRealityCriteria.targets[0].binding.trajectorySeed++;
  await expect(watchpoints(damaged)).rejects.toThrow("invalid_forecast_lock");
});

it("uses the exact original request in an interleaved ninety-day chain rather than the nearest recorded request", async () => {
  const targets = outcomeTargets(interleaved.bundle, "2027-01-10T04:00:00.000Z", true);
  const target = targets.find(item => item.conditions.find(condition => condition.ruleKey === "rule-3")?.sequence === 4)!;
  const response = target.conditions.find(condition => condition.ruleKey === "rule-3")!;
  const requirement = target.correctionRequirements!.find(item => item.ruleKey === "rule-3")!;
  const row = observation(interleaved.bundle);
  row.request_payload.target_key = target.key;
  row.request_payload.observations = target.conditions.map(condition => ({ key: condition.key, value: condition.key === requirement.requestConditionKey ? null : condition.key === response.key ? "negative" : condition.expectedValue, ...(condition.requiresTime && condition.key !== requirement.requestConditionKey ? { occurred_at: `2026-10-${String(10 + condition.sequence).padStart(2, "0")}T04:00:00.000Z` } : {}) }));
  const points = await watchpoints(interleaved.bundle, [row]);
  const responsePoint = points.items.find(point => point.targetKey === target.key && point.simulation.stepKey === target.review!.stepKeys[response.sequence - 1])!;
  expect(responsePoint.premise).toMatchObject({ kind: "response_assumption", requestConditionKey: requirement.requestConditionKey });
  expect(points.reviews[0].items).toContainEqual(expect.objectContaining({ watchpointKey: responsePoint.key, assessmentKind: "response_assumption", status: "unknown", reason: "request_unconfirmed" }));
});

function reader(bundle: unknown, rows: unknown[] = [], hasLock = true): SupabaseClient {
  const raw = bundle as Built["bundle"];
  return { from: (table: string) => {
    const data = table === "simulations" ? { result_bundle: raw } : table === "formal_forecast_locks" ? hasLock ? { history: raw.forecastPersistenceHistory, stored_at: "2026-10-06T03:59:59.999Z", reality_criteria: raw.frozenRealityCriteria } : null : rows;
    const query = { select: () => query, eq: () => query, order: () => query, maybeSingle: async () => ({ data, error: null }), then: (resolve: (value: unknown) => unknown) => Promise.resolve(resolve({ data, error: null })) };
    return query;
  } } as unknown as SupabaseClient;
}

it("offers concrete watchpoints from the exact frozen representative sample without changing outcome scoring", async () => {
  const outcomes = await readFormalOutcomes(reader(built.bundle), digitalLifeInput().ownerId, "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
  expect(outcomes).toMatchObject({ watchpoints: { version: "formal-run-watchpoints-v1", status: "available", items: expect.arrayContaining([expect.objectContaining({ kind: "information_request", targetKey: "target-1", reviewGroupKey: "review-group-1" }), expect.objectContaining({ kind: "visible_response" }), expect.objectContaining({ kind: "self_resource" })]) }, calibration: { status: "insufficient_data", sampleCount: 0 } });
}, 60_000);

it("marks historical absence of a durable lock explicitly and preserves the original observation path", async () => {
  const outcomes = await readFormalOutcomes(reader(built.bundle, [], false), digitalLifeInput().ownerId, "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
  expect(outcomes).toMatchObject({ lockStatus: "historical_lock_not_recorded", watchpoints: { status: "not_recorded", items: [], coverageLimitations: ["historical_lock_not_recorded"] }, calibration: { status: "insufficient_data", sampleCount: 0 } });
});

it("does not retrofit a missing historical frozen standard", async () => {
  const historical = { ...built.bundle } as Record<string, unknown>;
  delete historical.frozenRealityCriteria;
  const outcomes = await readFormalOutcomes(reader(historical), digitalLifeInput().ownerId, "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
  expect(outcomes).toMatchObject({ lockStatus: "available", watchpoints: { status: "not_recorded", items: [], coverageLimitations: ["frozen_criteria_not_recorded"] } });
  expect(historical).not.toHaveProperty("frozenRealityCriteria");
});
