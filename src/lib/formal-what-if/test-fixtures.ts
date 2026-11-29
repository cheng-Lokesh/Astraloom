import { digitalLifeInput, ids } from "@/lib/digital-life/test-fixtures";
import { digitalLifeRulesSchema } from "@/lib/digital-life/model";
import type { FormalSandboxRuntimeInput } from "@/lib/formal-sandbox/runtime";
import { runSymbolicLensSchema } from "@/lib/formal-sandbox/symbolic-lens";
import { emptySymbolicFixture } from "@/lib/formal-sandbox/symbolic-lens.test-fixtures";

export const acceptedAt = "2026-11-15T09:00:00.000Z";
export const startedAt = "2026-11-15T09:05:00.000Z";
export const baselineValue = "家庭支持待定";
export const variantValue = "家庭支持可用";

export function pairedInput(guarded = false, horizonDays: 30 | 90 = 30): FormalSandboxRuntimeInput {
  const input = digitalLifeInput();
  input.realityProfileSnapshot.profile.worldInputs.resources[0].usePerTick = null;
  input.realityProfileSnapshot.profile.externalVariables = [{ value: baselineValue, classification: "fact", evidenceSummary: "本人记录的当前安排" }];
  input.realityProfileSnapshot.profile.pressures = [{ value: "时间较紧", classification: "assumption", evidenceSummary: "本人暂定的条件" }];
  return {
    ...input, horizonDays, acceptedAt, startedAt, graphLockedAt: input.startedAt,
    symbolicLens: runSymbolicLensSchema.parse(emptySymbolicFixture("not_authorized", acceptedAt)),
    digitalLifeRules: digitalLifeRulesSchema.parse({
      version: "digital-life-rules-v3", graphSnapshotId: ids.graph, agentSnapshotId: ids.snapshot, profileRevision: 2, strategies: [],
      actions: [
        { key: "rule-1", pathKey: "main", actorKey: "person-1", when: { kind: "at_tick", tickIndex: 0 }, operation: { actionType: "update_commitment", commitmentKey: "commitment-1", label: "保留共同安排", status: "planned" }, classification: "assumption", confirmedForSimulation: true, evidenceSummary: "本人明确声明的模拟安排" },
        { key: "rule-2", pathKey: "main", actorKey: "person-1", when: { kind: "after_rule", ruleKey: "rule-1" }, operation: { actionType: "allocate_resource", resourceKey: "resource-1", amount: 2 }, ...(guarded ? { guard: { kind: "environment_equals", variableKey: "external-variable-1", value: baselineValue } } : {}), classification: "assumption", confirmedForSimulation: true, evidenceSummary: "本人明确声明的模拟分配" },
        { key: "rule-3", pathKey: "main", actorKey: "person-1", when: { kind: "after_rule", ruleKey: "rule-2" }, operation: { actionType: "update_commitment", commitmentKey: "commitment-1", label: "保留共同安排", status: "active" }, classification: "assumption", confirmedForSimulation: true, evidenceSummary: "本人明确声明的模拟安排" },
      ],
    }),
  };
}

/** Internal server-frozen execution input, never a browser request contract. */
export function pairRequest(guarded = false, horizonDays: 30 | 90 = 30) {
  return {
    version: "formal-what-if-execution-v1" as const,
    experimentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    frozenInput: pairedInput(guarded, horizonDays),
    change: { variableKey: "external-variable-1", value: variantValue, confirmedForSimulation: true as const },
  };
}
