import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as runtime from "@/lib/formal-sandbox/runtime";
import * as sensitivity from "@/lib/v2/trajectory-analysis/sensitivity";
import * as claimsReports from "@/lib/v2/claims-reports";
import { validateWorldV2 } from "@/lib/v2/agent-world/validation";
import { projectFormalSandboxResult } from "@/lib/formal-sandbox/result-projection.server";
import { acceptedAt, startedAt, baselineValue, variantValue, pairedInput, pairRequest } from "./test-fixtures";

type OrdinaryBundle = Extract<Awaited<ReturnType<typeof runtime.buildFormalSandboxRunV2>>, { ok: true }>["bundle"];
type CoreComparison = Extract<ReturnType<typeof sensitivity.compareSensitivityV2>, { ok: true }>;
type PairResult = { ok: false; errorCode: string } | { ok: true; pair: {
  version: "formal-what-if-pair-v1";
  baseline: Omit<OrdinaryBundle, "strategyPaths">;
  variant: Omit<OrdinaryBundle, "strategyPaths">;
  comparison: CoreComparison;
  downstreamComparison: { samples: Array<{ trajectorySeed: number; changed: boolean; firstDivergence: null | { tickIndex: number; reason: "operation" | "state" | "terminal" } }> };
  pairClaims: { claims: OrdinaryBundle["claims"]; report: OrdinaryBundle["report"] };
} };

// Resolve only an EXISTING module so RED is executable business absence, never a
// missing-module/export type-check failure. GREEN invokes the full implementation.
async function execute(request: unknown): Promise<PairResult> {
  const entry = (runtime as unknown as Record<string, unknown>).buildFormalWhatIfPairV1;
  return typeof entry === "function"
    ? await (entry as (input: unknown) => Promise<PairResult>)(request)
    : { ok: false, errorCode: "what_if_pair_not_implemented" };
}
function success(result: PairResult) {
  expect(result.ok, !result.ok ? result.errorCode : undefined).toBe(true);
  if (!result.ok) throw new Error(result.errorCode);
  return result.pair;
}
function downstreamEvents(bundle: Omit<OrdinaryBundle, "strategyPaths">, index: number) {
  const trajectory = bundle.trajectoryAnalysis.trajectories[index];
  const selected = new Set(trajectory.steps.flatMap(step => step.worldEventId ? [step.worldEventId] : []));
  return trajectory.finalWorld.worldEvents.filter(event => selected.has(event.id));
}
function assertChain(bundle: Omit<OrdinaryBundle, "strategyPaths">) {
  expect(bundle.runtimePath).toContain("stage8_canonical_validation");
  expect(bundle.forecastTiming).toMatchObject({ acceptedAt, simulationStartAt: startedAt });
  expect(bundle.trajectoryAnalysis.trajectories).toHaveLength(3);
  expect(bundle.claims.length).toBeGreaterThan(0);
  const eventIds = new Set(bundle.events.map(event => event.id));
  for (const claim of bundle.claims) {
    expect(claim.simulationEventIds.length).toBeGreaterThan(0);
    expect(claim.simulationEventIds.every(id => eventIds.has(id))).toBe(true);
  }
  expect(bundle.report.claimIds).toEqual(bundle.claims.map(claim => claim.id).sort());
  expect(bundle.forecastPersistenceHistory).toHaveLength(1);
  for (const world of bundle.worldSnapshots) expect(validateWorldV2(world)).toEqual({ ok: true, issues: [] });
}

describe("formal controlled What-if pair execution", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(acceptedAt)); });
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

  it.each([30, 90] as const)("reruns BOTH %s-day sides with one Core sensitivity call, matching seeds, policy candidates and RNG lane", async horizon => {
    const request = pairRequest(false, horizon), original = JSON.stringify(request);
    const compare = vi.spyOn(sensitivity, "compareSensitivityV2");
    const pair = success(await execute(request));
    expect(compare).toHaveBeenCalledTimes(1);
    expect(pair.comparison).toEqual(compare.mock.results[0].value);
    expect(pair.baseline.trajectoryAnalysis).toEqual(pair.comparison.baseline);
    expect(pair.variant.trajectoryAnalysis).toEqual(pair.comparison.variants[0].analysis);
    for (const bundle of [pair.baseline, pair.variant]) {
      assertChain(bundle);
      expect(bundle.trajectoryAnalysis.spec.trajectorySeeds).toEqual([1701, 1702, 1703]);
      expect(bundle.trajectoryAnalysis.spec.trajectoryTemplate.startAt).toBe(startedAt);
      expect(bundle).not.toHaveProperty("defaultPlanningSnapshot");
      expect(bundle.inputSnapshot).not.toHaveProperty("outcomeCalibration");
    }
    for (let sample = 0; sample < 3; sample += 1) {
      const left = pair.baseline.trajectoryAnalysis.trajectories[sample];
      const right = pair.variant.trajectoryAnalysis.trajectories[sample];
      expect(left.policyId).toBe(right.policyId); expect(left.policyVersion).toBe(right.policyVersion);
      expect(left.steps.map(step => ({ proposalId: step.proposalId, selectedCandidateIndex: step.selectedCandidateIndex, rngAudit: step.rngAudit })))
        .toEqual(right.steps.map(step => ({ proposalId: step.proposalId, selectedCandidateIndex: step.selectedCandidateIndex, rngAudit: step.rngAudit })));
      expect(downstreamEvents(pair.baseline, sample).map(event => event.operation)).toEqual(downstreamEvents(pair.variant, sample).map(event => event.operation));
    }
    const allEventIds = new Set([...pair.baseline.events, ...pair.variant.events].map(event => event.id));
    expect(pair.pairClaims.claims.length).toBeGreaterThan(0);
    expect(pair.pairClaims.claims.every(claim => claim.simulationEventIds.length > 0 && claim.simulationEventIds.every(id => allEventIds.has(id)))).toBe(true);
    expect(pair.pairClaims.report.claimIds).toEqual(pair.pairClaims.claims.map(claim => claim.id).sort());
    expect(JSON.stringify(request)).toBe(original);
  }, 60_000);

  it("permits a new enum hypothesis in the COMMON domain and changes exactly one pre-run value without changing Reality or assumption identity", async () => {
    const pair = success(await execute(pairRequest()));
    const left = pair.baseline.trajectoryAnalysis.spec.trajectoryTemplate.initialWorld;
    const right = pair.variant.trajectoryAnalysis.spec.trajectoryTemplate.initialWorld;
    const variable = left.externalVariables.find(item => item.key === "external-variable-1")!;
    expect(variable).toMatchObject({ variableType: "enum", value: baselineValue, allowedValues: [baselineValue, variantValue] });
    expect(right.externalVariables.find(item => item.id === variable.id)).toMatchObject({ value: variantValue, allowedValues: [baselineValue, variantValue] });
    expect(left.externalVariables.map(item => item.id)).toEqual(right.externalVariables.map(item => item.id));
    expect(right.externalVariables.filter(item => item.id !== variable.id)).toEqual(left.externalVariables.filter(item => item.id !== variable.id));
    expect(right.resources).toEqual(left.resources); expect(right.relations).toEqual(left.relations);
    expect(right.constraints).toEqual(left.constraints); expect(right.entities).toEqual(left.entities);
    expect(right.agentDefinitions).toEqual(left.agentDefinitions); expect(right.agentStates).toEqual(left.agentStates);
    expect(right.realityBoundarySnapshot).toEqual(left.realityBoundarySnapshot);
    expect(pair.variant.sourceBoundary).toEqual(pair.baseline.sourceBoundary);
    expect(pair.variant.inputSnapshot.realityProfileSnapshot).toEqual(pair.baseline.inputSnapshot.realityProfileSnapshot);
    expect(pair.variant.inputSnapshot.realityProfileSnapshot.profile.externalVariables[0].value).toBe(baselineValue);
    expect(pair.baseline.sourceBoundary.evidenceLedger.items.some(item => item.statement.includes(variantValue))).toBe(false);
    expect(pair.baseline.sourceBoundary.assumptionLedger.assumptions.some(item => item.statement.includes(variantValue) && item.factStatus === "not_real_world_fact")).toBe(true);
    expect(right.worldEvents).toHaveLength(left.worldEvents.length + 1);
    expect(right.worldEvents.at(-1)).toMatchObject({ operation: { actionType: "update_external_variable", variableId: variable.id, value: variantValue } });
  }, 60_000);

  it("reports no downstream change when only the controlled initial value/IDs/causal references differ", async () => {
    const pair = success(await execute(pairRequest()));
    expect(pair.downstreamComparison.samples).toEqual([1701, 1702, 1703].map(trajectorySeed => ({ trajectorySeed, changed: false, firstDivergence: null })));
    expect(pair.comparison.variants[0].pairedSeedDifferences).toHaveLength(3);
    // Raw Core changed is preserved, never overwritten by the UI-level semantic comparison.
    for (const raw of pair.comparison.variants[0].pairedSeedDifferences) expect(typeof raw.changed).toBe("boolean");
  }, 60_000);

  it("locates the true first downstream guard divergence after the shared first action", async () => {
    const pair = success(await execute(pairRequest(true)));
    for (let sample = 0; sample < 3; sample += 1) {
      expect(downstreamEvents(pair.baseline, sample).map(event => event.operation.actionType)).toEqual(["update_commitment", "allocate_resource", "update_commitment"]);
      expect(downstreamEvents(pair.variant, sample).map(event => event.operation.actionType)).toEqual(["update_commitment"]);
      expect(pair.baseline.worldSnapshots[sample].resources[0].available).toBe(6);
      expect(pair.variant.worldSnapshots[sample].resources[0].available).toBe(8);
    }
    expect(pair.downstreamComparison.samples).toEqual([1701, 1702, 1703].map(trajectorySeed => ({ trajectorySeed, changed: true, firstDivergence: { tickIndex: 1, reason: "terminal" } })));
  }, 60_000);

  it("publishes neither side if the second side fails its report gate after the first side succeeds", async () => {
    const original = claimsReports.buildClaimsReportV2;
    const failure = original({});
    expect(failure.ok).toBe(false);
    const report = vi.spyOn(claimsReports, "buildClaimsReportV2").mockImplementationOnce(original).mockImplementationOnce(() => failure);
    const result = await execute(pairRequest());
    expect(report).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ ok: false, errorCode: "report_build_failed" });
    expect(result).not.toHaveProperty("pair"); expect(result).not.toHaveProperty("bundle");
    expect(result).not.toHaveProperty("baseline"); expect(result).not.toHaveProperty("variant");
  }, 60_000);

  it("preserves the entire ordinary-run JSON and projection without pair metadata", async () => {
    const input = pairedInput();
    delete input.acceptedAt; delete input.graphLockedAt;
    if ("frozenAt" in input.symbolicLens) input.symbolicLens.frozenAt = input.startedAt;
    const result = await runtime.buildFormalSandboxRunV2(input);
    expect(result.ok, !result.ok ? result.errorCode : undefined).toBe(true); if (!result.ok) throw new Error(result.errorCode);
    const serialized = JSON.stringify(result);
    expect(createHash("sha256").update(serialized).digest("hex")).toBe("d5df1ed01b33c86a58fa1b894313a662df3d38e51f0b3b065444356c6bfe4ef4");
    expect(projectFormalSandboxResult(JSON.parse(JSON.stringify(result.bundle)))).not.toBeNull();
    expect(serialized).not.toMatch(/formal-what-if|sensitivity_analysis_v2|whatIfDeclaration/);
  }, 60_000);
});
