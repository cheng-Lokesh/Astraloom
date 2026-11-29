import { beforeAll, describe, expect, it } from "vitest";
import type { FormalOutcomeProjection } from "./contracts";
import { formalRunWatchpointsSchema, formalWatchpointSchema } from "./watchpoint-contracts";
import { reviewFormalWatchpoint } from "./watchpoint-review";
import { buildWatchpointTestFixture } from "./watchpoint-test-fixtures";

type Fixture = Awaited<ReturnType<typeof buildWatchpointTestFixture>>;
let response: Fixture, resource: Fixture;
beforeAll(async () => { response = await buildWatchpointTestFixture(); resource = await buildWatchpointTestFixture("resource_guard"); }, 60_000);
function receipt(fixture: Fixture, update: (entry: FormalOutcomeProjection["history"][number]["observations"][number]) => FormalOutcomeProjection["history"][number]["observations"][number]) {
  const original = fixture.outcomes.history[0];
  return { ...original, observations: original.observations.map(entry => update({ ...entry })) };
}
function assess(fixture: Fixture, kind: "visible_response" | "self_resource" | "information_request", observation = fixture.outcomes.history[0]) {
  const point = fixture.outcomes.watchpoints!.items.find(point => point.kind === kind)!;
  return reviewFormalWatchpoint(point, fixture.outcomes.targets.find(target => target.key === point.targetKey)!, observation, ["step-3"]);
}

describe("one-receipt premise review", () => {
  it.each(["request", "scope", "source", "time", "reverse", "same_time"] as const)("keeps a visible response unknown when %s is unconfirmed", kind => {
    const point = response.outcomes.watchpoints!.items.find(point => point.kind === "visible_response")!, premise = point.premise!;
    if (premise.kind !== "response_assumption") throw new Error("fixture premise");
    const sourceKey = response.outcomes.targets[0].conditions.find(condition => condition.measurement === "response_source")!.key;
    const changed = receipt(response, entry => {
      if (kind === "request" && entry.key === premise.requestConditionKey) return { ...entry, value: false, occurredAt: null };
      if (kind === "scope" && entry.key === point.reviewPrerequisites.scopeConditionKeys[0]) return { ...entry, value: false };
      if (kind === "source" && entry.key === sourceKey) return { ...entry, value: null };
      if (entry.key === premise.conditionKey && ["time", "reverse", "same_time"].includes(kind)) return { ...entry, occurredAt: kind === "time" ? null : kind === "reverse" ? "2026-10-10T04:00:00.000Z" : "2026-10-11T04:00:00.000Z" };
      return entry;
    });
    expect(assess(response, "visible_response", changed)[0]).toMatchObject({ status: "unknown", reason: { request: "request_unconfirmed", scope: "scope_unconfirmed", source: "response_source_unconfirmed", time: "time_unconfirmed", reverse: "actual_order_invalid", same_time: "actual_order_invalid" }[kind], affectedStepKeys: [] });
  });
  it("allows a matching visible response only with this receipt's exact request, time, scope and source", () => {
    const key = response.outcomes.targets[0].conditions.find(condition => condition.kind === "update_relation_signal" && condition.measurement === "operation")!.key;
    const changed = receipt(response, entry => entry.key === key ? { ...entry, value: "positive" } : entry);
    expect(assess(response, "visible_response", changed)[0]).toMatchObject({ status: "consistent", reason: "visible_response_matches", affectedStepKeys: [] });
  });
  it("shows a request as a recorded condition rather than a relationship reversal", () => {
    expect(assess(response, "information_request")[0]).toMatchObject({ assessmentKind: "recorded_condition", status: "consistent" });
    const key = response.outcomes.targets[0].conditions.find(condition => condition.kind === "request_information" && condition.measurement === "operation")!.key;
    const changed = receipt(response, entry => entry.key === key ? { ...entry, value: false, occurredAt: null } : entry);
    expect(assess(response, "information_request", changed)[0]).toMatchObject({ assessmentKind: "recorded_condition", status: "needs_review", reason: "condition_differs", conditionKeys: [key] });
  });
  it("keeps a resource guard unknown across receipts even if each missing field exists elsewhere", () => {
    const point = resource.outcomes.watchpoints!.items[0];
    const changed = receipt(resource, entry => point.reviewPrerequisites.scopeConditionKeys.includes(entry.key) ? { ...entry, value: null } : entry);
    expect(assess(resource, "self_resource", changed).find(item => item.assessmentKind === "resource_guard")).toMatchObject({ status: "unknown", reason: "scope_unconfirmed", affectedStepKeys: [] });
  });
  it.each(["out_of_window", "after_recording", "missing"])("does not use %s resource time for guard substitution", kind => {
    const point = resource.outcomes.watchpoints!.items[0], premise = point.premise!;
    if (premise.kind !== "resource_balance") throw new Error("fixture premise");
    const changed = receipt(resource, entry => entry.key === premise.conditionKey ? { ...entry, occurredAt: kind === "missing" ? null : kind === "out_of_window" ? "2026-10-01T04:00:00.000Z" : "2026-10-30T04:00:00.000Z" } : entry);
    expect(assess(resource, "self_resource", changed).find(item => item.assessmentKind === "resource_guard")).toMatchObject({ status: "unknown", reason: "time_unconfirmed" });
  });
  it("evaluates both frozen comparison directions using independent before values only", () => {
    const point = resource.outcomes.watchpoints!.items[0], target = resource.outcomes.targets[0];
    const premise = point.premise!;
    if (premise.kind !== "resource_balance") throw new Error("fixture premise");
    const changed = receipt(resource, entry => entry.key === premise.conditionKey ? { ...entry, value: 4 } : entry);
    expect(assess(resource, "self_resource", changed).find(item => item.assessmentKind === "resource_guard")).toMatchObject({ status: "consistent", reason: "resource_guard_satisfied" });
    const lower = formalWatchpointSchema.parse({ ...point, premise: { ...premise, comparison: "lte" } });
    expect(reviewFormalWatchpoint(lower, target, changed, []).find(item => item.assessmentKind === "resource_guard")?.status).toBe("consistent");
    const tooLarge = receipt(resource, entry => entry.key === premise.conditionKey ? { ...entry, value: 5 } : entry);
    expect(reviewFormalWatchpoint(lower, target, tooLarge, []).find(item => item.assessmentKind === "resource_guard")?.status).toBe("needs_review");
  });
  it("distinguishes partial recorded conditions, missing times and resource-before observations", () => {
    const point = resource.outcomes.watchpoints!.items[0], operation = point.expected.find(item => item.measurement === "operation")!.conditionKey;
    const missing = receipt(resource, entry => entry.key === operation ? { ...entry, value: null, occurredAt: null } : entry);
    expect(assess(resource, "self_resource", missing)[0]).toMatchObject({ status: "needs_review", reason: "condition_differs" });
    const allUnknown = resource.outcomes.history[1];
    expect(assess(resource, "self_resource", allUnknown)[0].status).toBe("unknown");
    const same = receipt(resource, entry => ({ ...entry, value: resource.outcomes.targets[0].conditions.find(condition => condition.key === entry.key)!.expectedValue }));
    expect(assess(resource, "self_resource", same)[0]).toMatchObject({ status: "consistent", reason: "condition_matches" });
    const incomplete = receipt(resource, entry => entry.key === operation ? { ...entry, value: null, occurredAt: null } : { ...entry, value: resource.outcomes.targets[0].conditions.find(condition => condition.key === entry.key)!.expectedValue });
    expect(assess(resource, "self_resource", incomplete)[0]).toMatchObject({ status: "unknown", reason: "observation_incomplete" });
  });
  it("rejects reversed actual resource order even when all quantities match their frozen standard", () => {
    const target = resource.outcomes.targets[0];
    const changed = receipt(resource, entry => {
      const condition = target.conditions.find(condition => condition.key === entry.key)!;
      return { ...entry, value: condition.expectedValue, ...(condition.measurement === "resource_after" ? { occurredAt: "2026-10-10T04:00:00.000Z" } : {}) };
    });
    expect(assess(resource, "self_resource", changed)[0]).toMatchObject({ assessmentKind: "recorded_condition", status: "unknown", reason: "actual_order_invalid", affectedStepKeys: [] });
    expect(assess(resource, "self_resource", changed).find(item => item.assessmentKind === "resource_guard")?.status).toBe("consistent");
  });
});

describe("watchpoint browser contract", () => {
  it.each(["world_resource_v2_private", "11111111-1111-4111-8111-111111111111", "person@example.test"])("rejects private display input %s", label => {
    expect(formalWatchpointSchema.safeParse({ ...resource.outcomes.watchpoints!.items[0], label }).success).toBe(false);
  });
  it("accepts the complete supported capacity of 32 frozen targets with six selected events each", () => {
    const point = resource.outcomes.watchpoints!.items[0];
    expect(formalRunWatchpointsSchema.safeParse({ ...resource.outcomes.watchpoints, items: Array.from({ length: 192 }, (_, index) => ({ ...point, key: `watchpoint-${index + 1}` })) }).success).toBe(true);
    expect(formalRunWatchpointsSchema.safeParse({ ...resource.outcomes.watchpoints, ownerId: "private" }).success).toBe(false);
  });
});
