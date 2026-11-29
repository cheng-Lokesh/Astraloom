import { beforeAll, describe, expect, it } from "vitest";
import { formalOutcomeProjectionSchema, type FormalOutcomeProjection } from "./contracts";
import { buildWatchpointTestFixture } from "./watchpoint-test-fixtures";

let response: FormalOutcomeProjection;
let resource: FormalOutcomeProjection;
beforeAll(async () => {
  response = (await buildWatchpointTestFixture()).outcomes;
  resource = (await buildWatchpointTestFixture("resource_guard")).outcomes;
}, 30_000);

const point = (dto: FormalOutcomeProjection) => dto.watchpoints!.items[0];
const target = (dto: FormalOutcomeProjection) => dto.targets.find(item => item.key === point(dto).targetKey)!;
const responsePoint = (dto: FormalOutcomeProjection) => dto.watchpoints!.items.find(item => item.kind === "visible_response")!;
type Mutation = (dto: FormalOutcomeProjection) => void;

describe("typed watchpoint projection references", () => {
  it("accepts real runtime response and resource-guard projections", () => {
    expect(formalOutcomeProjectionSchema.safeParse(response).success).toBe(true);
    expect(formalOutcomeProjectionSchema.safeParse(resource).success).toBe(true);
  });
  it("preserves absent and empty unsupported legacy watchpoints", () => {
    const dto = structuredClone(response);
    delete dto.watchpoints;
    expect(formalOutcomeProjectionSchema.safeParse(dto).success).toBe(true);
    dto.watchpoints = { version: "formal-run-watchpoints-v1", status: "unsupported", items: [], reviews: [], coverageLimitations: ["legacy_criteria_unsupported"] };
    expect(formalOutcomeProjectionSchema.safeParse(dto).success).toBe(true);
  });
  it("allows independent targets to reuse local condition ordinals", () => {
    const dto = structuredClone(response);
    dto.targets.push({ ...structuredClone(dto.targets[0]), key: "target-999" });
    expect(formalOutcomeProjectionSchema.safeParse(dto).success).toBe(true);
  });

  const mutations: Array<[string, Mutation]> = [
    ["dangling target", dto => { point(dto).targetKey = "target-999"; }],
    ["target without available criteria", dto => { target(dto).criteriaStatus = "not_recorded"; }],
    ["target without v2 criteria", dto => { delete target(dto).criteriaVersion; }],
    ["target without review", dto => { delete target(dto).review; }],
    ["dangling review group", dto => { point(dto).reviewGroupKey = "review-group-999"; }],
    ["step outside frozen target", dto => { point(dto).simulation.stepKey = "step-999"; }],
    ["group assigned to the wrong frozen step", dto => { const review = target(dto).review!; [review.stepKeys[0], review.stepKeys[1]] = [review.stepKeys[1], review.stepKeys[0]]; }],
    ["duplicate frozen review step", dto => { target(dto).review!.stepKeys[1] = target(dto).review!.stepKeys[0]; }],
    ["duplicate frozen review group", dto => { target(dto).review!.groups[1].key = target(dto).review!.groups[0].key; }],
    ["group and step cardinality mismatch", dto => { target(dto).review!.stepKeys.pop(); }],
    ["condition sequence contradicting its group", dto => { target(dto).conditions[0].sequence = 99; }],
    ["dangling point condition", dto => { point(dto).conditionKeys[0] = "condition-999"; }],
    ["reordered point conditions", dto => { point(dto).conditionKeys.reverse(); }],
    ["duplicate point conditions", dto => { point(dto).conditionKeys.push(point(dto).conditionKeys[0]); }],
    ["dangling expected condition", dto => { point(dto).expected[0].conditionKey = "condition-999"; }],
    ["missing expected condition", dto => { point(dto).expected.pop(); }],
    ["contradictory expected value", dto => { point(dto).expected[0].value = null; }],
    ["contradictory expected measurement", dto => { point(dto).expected[0].measurement = "event_count"; }],
    ["contradictory operation rule", dto => { responsePoint(dto).simulation.ruleKey = "rule-999"; }],
    ["contradictory operation kind", dto => { point(dto).kind = "self_resource"; }],
    ["contradictory observation window", dto => { point(dto).observationWindow.horizonEnd = "2099-01-01T00:00:00Z"; }],
    ["dangling scope prerequisite", dto => { point(dto).reviewPrerequisites.scopeConditionKeys.push("condition-999"); }],
    ["wrong scope prerequisite type", dto => { point(dto).reviewPrerequisites.scopeConditionKeys = [point(dto).expected.find(item => item.measurement === "operation")!.conditionKey]; }],
    ["missing scope prerequisite", dto => { point(dto).reviewPrerequisites.scopeConditionKeys = []; }],
    ["dangling time prerequisite", dto => { point(dto).reviewPrerequisites.actualTimeConditionKeys.push("condition-999"); }],
    ["missing actual-time prerequisite", dto => { point(dto).reviewPrerequisites.actualTimeConditionKeys = []; }],
    ["dangling premise request", dto => { const premise = responsePoint(dto).premise!; if (premise.kind === "response_assumption") premise.requestConditionKey = "condition-999"; }],
    ["contradictory premise signal", dto => { const premise = responsePoint(dto).premise!; if (premise.kind === "response_assumption") premise.expectedSignal = premise.expectedSignal === "negative" ? "positive" : "negative"; }],
    ["missing visible-response premise", dto => { responsePoint(dto).premise = null; }],
    ["duplicate watchpoint key", dto => { dto.watchpoints!.items.push(structuredClone(point(dto))); }],
    ["duplicate target key", dto => { dto.targets.push(structuredClone(target(dto))); }],
    ["duplicate target condition key", dto => { target(dto).conditions.push(structuredClone(target(dto).conditions[0])); }],
    ["dangling receipt review", dto => { dto.watchpoints!.reviews[0].observationKey = "observation-999"; }],
    ["duplicate receipt review", dto => { dto.watchpoints!.reviews.push(structuredClone(dto.watchpoints!.reviews[0])); }],
    ["duplicate history receipt", dto => { dto.history.push(structuredClone(dto.history[0])); }],
    ["review outside receipt target", dto => { dto.targets.push({ ...structuredClone(dto.targets[0]), key: "target-999" }); dto.history[0].targetKey = "target-999"; }],
    ["dangling review watchpoint", dto => { dto.watchpoints!.reviews[0].items[0].watchpointKey = "watchpoint-999"; }],
    ["dangling review condition", dto => { dto.watchpoints!.reviews[0].items[0].conditionKeys = ["condition-999"]; }],
    ["unrelated review condition", dto => { const review = dto.watchpoints!.reviews[0].items[0]; const own = dto.watchpoints!.items.find(item => item.key === review.watchpointKey)!; review.conditionKeys = [target(dto).conditions.find(item => !own.conditionKeys.includes(item.key))!.key]; }],
    ["affected step outside target", dto => { dto.watchpoints!.reviews[0].items[0].affectedStepKeys = ["step-999"]; }],
    ["affected step pointing to itself", dto => { const review = dto.watchpoints!.reviews[0].items[0]; review.affectedStepKeys = [dto.watchpoints!.items.find(item => item.key === review.watchpointKey)!.simulation.stepKey]; }],
    ["unsupported status carrying active content", dto => { dto.watchpoints!.status = "unsupported"; }],
    ["available status with no items", dto => { dto.watchpoints!.items = []; dto.watchpoints!.reviews = []; }],
  ];
  it.each(mutations)("rejects %s before it reaches observation writes", (_, mutate) => {
    const dto = structuredClone(response);
    mutate(dto);
    expect(formalOutcomeProjectionSchema.safeParse(dto).success).toBe(false);
  });

  it.each([
    ["guard using operation instead of pre-action balance", (dto: FormalOutcomeProjection) => { const premise = point(dto).premise!; if (premise.kind === "resource_balance") premise.conditionKey = premise.operationConditionKey; }],
    ["guard using a different operation", (dto: FormalOutcomeProjection) => { const premise = point(dto).premise!; if (premise.kind === "resource_balance") premise.operationConditionKey = premise.conditionKey; }],
    ["guard with inconsistent resource unit", (dto: FormalOutcomeProjection) => { const premise = point(dto).premise!; if (premise.kind === "resource_balance") premise.unit = "天"; }],
  ] satisfies Array<[string, Mutation]>)("rejects %s", (_, mutate) => {
    const dto = structuredClone(resource);
    mutate(dto);
    expect(formalOutcomeProjectionSchema.safeParse(dto).success).toBe(false);
  });
});
