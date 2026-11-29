import { z } from "zod";
import {
  digitalLifeSafeText,
  type DigitalLifeRules,
} from "@/lib/digital-life/model";
import type { SafeDigitalLifeContext } from "@/lib/formal-sandbox/model-context";

export const sceneResource = z
  .object({
    label: digitalLifeSafeText.max(80),
    unit: digitalLifeSafeText.max(32),
    resourceType: z.enum([
      "time",
      "budget",
      "information",
      "position_availability",
    ]),
    available: z.number().positive().max(1_000_000),
  })
  .strict();
export type SceneResource = z.infer<typeof sceneResource>;
export type SceneStep = (
  | { kind: "action"; text: string }
  | { kind: "ask"; person: string; text: string }
  | { kind: "response"; signal: "positive" | "neutral" | "negative" }
  | { kind: "spend"; resourceIndex: number; amount: number }
) & { whileCondition?: string };
export type ScenePath = { label: string; steps: SceneStep[] };
export type ScenePlan = { paths: ScenePath[]; resources?: SceneResource[] };
export function suggestedPaths(
  options: string[],
  situation: string,
): ScenePath[] {
  const intention =
    /(?:^|[。！？；;\n])\s*我(?:打算|计划|准备|决定)([^。！？；;\n]{1,100})(?:[。！？；;\n]|$)/u
      .exec(situation)?.[1]
      .trim();
  const labels = options.length ? options : [intention ?? ""];
  return labels.map((label) => ({
    label,
    steps: [{ kind: "action", text: label }],
  }));
}

export function scenePlanError(
  plan: ScenePlan,
  selected: readonly string[],
  maxSteps: number,
) {
  if (!plan.paths.length || plan.paths.length > 3)
    return "请填写一至三种想尝试的做法。";
  if (
    new Set(plan.paths.map((path) => path.label.trim())).size !==
    plan.paths.length
  )
    return "请用不同的名称区分每条路径。";
  const resources = plan.resources ?? [];
  if (
    resources.length > 8 ||
    new Set(resources.map((r) => r.label.trim())).size !== resources.length
  )
    return "最多填写八项资源，请给每项资源一个不同的名称。";
  if (resources.some((resource) => !sceneResource.safeParse(resource).success))
    return "请填写这项资源的名称、单位和可用数量。";
  for (const path of plan.paths) {
    if (!digitalLifeSafeText.max(100).safeParse(path.label).success)
      return "请给每条路径填写这次想尝试的具体做法。";
    if (!path.steps.length || path.steps.length > maxSteps)
      return "请核对每条路径的步骤数。";
    const remaining = resources.map((resource) => resource.available);
    for (const [i, step] of path.steps.entries()) {
      if (
        step.whileCondition &&
        (step.kind === "response" ||
          !digitalLifeSafeText.safeParse(step.whileCondition).success)
      )
        return "请核对步骤的外部条件。";
      if (
        (step.kind === "action" || step.kind === "ask") &&
        !digitalLifeSafeText.safeParse(step.text).success
      )
        return "请填写每一步的行动或询问内容。";
      if (step.kind === "ask" && !selected.includes(step.person))
        return "请为询问步骤选择一位本次已确认的参与者。";
      if (step.kind === "response" && path.steps[i - 1]?.kind !== "ask")
        return "回应假设应放在对应的询问之后。";
      if (step.kind === "spend") {
        if (
          !Number.isInteger(step.resourceIndex) ||
          !resources[step.resourceIndex] ||
          !Number.isFinite(step.amount) ||
          step.amount <= 0 ||
          step.amount > remaining[step.resourceIndex]
        )
          return "这条路径的资源投入需要在可用数量内。";
        remaining[step.resourceIndex] -= step.amount;
      }
    }
  }
  return null;
}

export function compileScenePlan(
  context: SafeDigitalLifeContext,
  plan: ScenePlan,
  horizon: 30 | 90,
): DigitalLifeRules | null {
  const contacts = context.agents.filter(
    (a) => a.role === "npc" || a.role === "group",
  );
  if (
    scenePlanError(
      plan,
      contacts.map((a) => a.label),
      horizon === 30 ? 3 : 6,
    )
  )
    return null;
  const core = context.agents.find((a) => a.role === "user_core");
  if (!core) return null;
  const variants = context.agents.filter((a) => a.role === "user_variant");
  const resources = (plan.resources ?? []).map((resource) =>
    context.resources.filter(
      (saved) =>
        saved.label === resource.label &&
        saved.unit === resource.unit &&
        saved.available === resource.available,
    ),
  );
  const actions: DigitalLifeRules["actions"] = [],
    strategies: DigitalLifeRules["strategies"] = [];
  for (const [index, path] of plan.paths.entries()) {
    const namedVariant = variants.find((agent) => agent.label === path.label);
    const self = index === 0 ? core : (namedVariant ?? variants[index - 1]);
    if (!self) return null;
    const pathKey = index === 0 ? "main" : self.key;
    if (index)
      strategies.push({
        participantKey: self.key,
        label: path.label,
        confirmedForSimulation: true,
        evidenceSummary: "本人选择的备选做法",
      });
    let previousKey = "",
      contacted = "";
    for (const [position, step] of path.steps.entries()) {
      const key = "rule-" + (actions.length + 1);
      let actorKey = self.key;
      let operation: DigitalLifeRules["actions"][number]["operation"];
      switch (step.kind) {
        case "action":
          operation = {
            actionType: "update_commitment",
            commitmentKey: "commitment-" + (actions.length + 1),
            label: step.text,
            status: "planned",
          };
          break;
        case "ask": {
          const targets = contacts.filter((a) => a.label === step.person);
          if (targets.length !== 1) return null;
          contacted = targets[0].key;
          operation = {
            actionType: "request_information",
            targetPersonKey: contacted,
            question: step.text,
          };
          break;
        }
        case "response": {
          const relation = context.relationships.find(
            (r) =>
              (r.fromPersonKey === core.key && r.toPersonKey === contacted) ||
              (r.toPersonKey === core.key && r.fromPersonKey === contacted),
          );
          if (!relation) return null;
          actorKey = contacted;
          operation = {
            actionType: "update_relation_signal",
            relationKey: relation.key,
            signal: step.signal,
          };
          break;
        }
        case "spend":
          if (resources[step.resourceIndex]?.length !== 1) return null;
          operation = {
            actionType: "allocate_resource",
            resourceKey: resources[step.resourceIndex][0].key,
            amount: step.amount,
          };
          break;
      }
      const variables = (context.variables ?? []).filter(
        (v) =>
          v.key.startsWith("external-variable-") &&
          v.value === step.whileCondition,
      );
      if (step.whileCondition && variables.length !== 1) return null;
      actions.push({
        key,
        pathKey,
        actorKey,
        ...(step.whileCondition
          ? {
              guard: {
                kind: "environment_equals" as const,
                variableKey: variables[0].key,
                value: step.whileCondition,
              },
            }
          : {}),
        when: position
          ? { kind: "after_rule", ruleKey: previousKey }
          : { kind: "at_tick", tickIndex: 0 },
        operation,
        classification: "assumption",
        confirmedForSimulation: true,
        evidenceSummary:
          step.kind === "response"
            ? "本人选择检验的可见回应假设"
            : "本人为这条路径确认的模拟步骤",
      });
      previousKey = key;
    }
  }
  return {
    version: actions.some((action) => action.guard)
      ? "digital-life-rules-v3"
      : "digital-life-rules-v1",
    graphSnapshotId: context.graphSnapshotId,
    agentSnapshotId: context.agentSnapshotId,
    profileRevision: context.profileRevision,
    strategies,
    actions,
  };
}
