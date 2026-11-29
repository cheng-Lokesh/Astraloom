import { z } from "zod";
import type { BatchAnalysisV2 } from "@/lib/v2/trajectory-analysis/types";
import { projectFormalSandboxResult } from "../result-projection.server";
import { parseOutcomeBundle } from "./core-adapter";
import type { FormalOutcomeProjection } from "./contracts";
import { realityCriteriaV2Schema } from "./reality-criteria-v2";
import { formalRunWatchpointsSchema, type FormalRunWatchpoints, type FormalWatchpoint } from "./watchpoint-contracts";
import { reviewFormalWatchpoint } from "./watchpoint-review";

/** Called only after owner-scoped durable-lock and frozen-criteria validation. No new Run or lock is built. */
export function projectFormalRunWatchpoints(raw: unknown, outcomes: FormalOutcomeProjection): FormalRunWatchpoints {
  const empty = (status: FormalRunWatchpoints["status"], limitation: FormalRunWatchpoints["coverageLimitations"][number]): FormalRunWatchpoints => ({ version: "formal-run-watchpoints-v1", status, items: [], reviews: [], coverageLimitations: [limitation] });
  if (outcomes.lockStatus !== "available") return empty("not_recorded", "historical_lock_not_recorded");
  const bundle = parseOutcomeBundle(raw), saved = bundle.frozenRealityCriteria;
  if (saved == null) return empty("not_recorded", "frozen_criteria_not_recorded");
  if (z.object({ version: z.literal("formal-reality-criteria-v1") }).safeParse(saved).success) return empty("unsupported", "legacy_criteria_unsupported");
  const criteria = realityCriteriaV2Schema.parse(saved);
  if (criteria.pathKey !== "main" || bundle.inputSnapshot.activePathKey !== "main") throw new Error("invalid_forecast_lock");
  if (!criteria.targets.length) return empty("unsupported", "no_supported_frozen_targets");
  const safe = projectFormalSandboxResult(raw), timeline = safe?.timeline, model = bundle.inputSnapshot.digitalLifeModel;
  if (!timeline || !model) throw new Error("invalid_forecast_lock");
  const analysis = bundle.trajectoryAnalysis as BatchAnalysisV2;
  const flatEvents = z.array(z.object({ id: z.string(), branchId: z.string() }).passthrough()).parse(bundle.events);
  const items: FormalWatchpoint[] = [], coverage = new Set<FormalRunWatchpoints["coverageLimitations"][number]>();
  const successors = new Map<string, string[]>();
  for (const frozen of criteria.targets) {
    const target = outcomes.targets.find(item => item.key === frozen.targetKey);
    const sampleIndex = analysis.trajectories.findIndex(item => item.trajectoryId === frozen.binding.trajectoryId && item.trajectorySeed === frozen.binding.trajectorySeed);
    const trajectory = analysis.trajectories[sampleIndex], sample = timeline.samples[sampleIndex];
    if (!target || target.criteriaStatus !== "available" || !sample || !trajectory || frozen.binding.eventIds.length !== frozen.review.stepKeys.length || frozen.binding.ruleKeys.length !== frozen.binding.eventIds.length) throw new Error("invalid_forecast_lock");
    for (const [index, eventId] of frozen.binding.eventIds.entries()) {
      const rawEvent = trajectory.finalWorld.worldEvents.find(item => item.id === eventId), flatIndex = flatEvents.findIndex(item => item.id === eventId && item.branchId === trajectory.trajectoryId);
      const stepKey = flatIndex >= 0 ? `step-${flatIndex + 1}` : null;
      const step = sample.ticks.find(tick => tick.event?.stepKey === stepKey), event = step?.event;
      const targetClaimKey = `claim-${Number(frozen.targetKey.slice(7))}`;
      const ruleKey = frozen.binding.ruleKeys[index], rule = ruleKey === null ? undefined : model.rules.actions.find(item => item.key === ruleKey && item.pathKey === "main");
      if (!rawEvent || !event || stepKey !== frozen.review.stepKeys[index] || !event.claimKeys.includes(targetClaimKey) || ruleKey !== null && (!rule || !event.causes.ruleKeys?.includes(ruleKey))) throw new Error("invalid_forecast_lock");
      const kind = rawEvent.operation.actionType === "allocate_resource" ? "self_resource" : rawEvent.operation.actionType === "request_information" ? "information_request" : rawEvent.operation.actionType === "update_relation_signal" ? "visible_response" : null;
      if (!kind) { coverage.add("other_action_kinds_not_covered"); continue; }
      // The frozen ordered step->group binding, rather than a label/nearest sequence lookup, owns the association.
      const group = frozen.review.groups[index];
      const conditions = group?.conditionKeys.map(key => frozen.conditions.find(condition => condition.key === key));
      const operation = conditions?.find(condition => condition?.measurement === "operation");
      if (!group || !conditions || conditions.some(condition => !condition) || !operation || conditions.some(condition => condition!.sequence !== index + 1)) throw new Error("invalid_forecast_lock");
      const resourceChange = kind === "self_resource" ? event.changes.find(change => change.kind === "resource") : undefined;
      const unit = resourceChange?.unit ?? null;
      const requirement = target.correctionRequirements?.find(item => item.ruleKey === ruleKey && item.conditionKey === operation.key);
      let premise: FormalWatchpoint["premise"] = null;
      let scopeKeys = conditions.filter(condition => condition!.kind === "scope_confirmation").map(condition => condition!.key);
      let timeKeys = conditions.filter(condition => condition!.requiresTime).map(condition => condition!.key);
      if (kind === "visible_response") {
        if (!requirement?.requestConditionKey || !["positive", "neutral", "negative"].includes(String(operation.expectedValue))) throw new Error("invalid_forecast_lock");
        premise = { kind: "response_assumption", conditionKey: operation.key, requestConditionKey: requirement.requestConditionKey, expectedSignal: operation.expectedValue as "positive" | "neutral" | "negative" };
        scopeKeys = requirement.requiredTrueConditionKeys;
        timeKeys = [requirement.requestConditionKey, operation.key];
      }
      if (rule && "guard" in rule && rule.guard) {
        const guard = rule.guard;
        if (kind === "self_resource" && guard.kind === "resource_balance" && rule.operation.actionType === "allocate_resource" && guard.resourceKey === rule.operation.resourceKey && unit) {
          const before = conditions.find(condition => condition!.measurement === "resource_before");
          if (!before) throw new Error("invalid_forecast_lock");
          premise = { kind: "resource_balance", conditionKey: before.key, operationConditionKey: operation.key, comparison: guard.operator, threshold: guard.value, unit };
        } else coverage.add("unsupported_guard_scope");
      }
      const point: FormalWatchpoint = { key: `watchpoint-${items.length + 1}`, targetKey: target.key, reviewGroupKey: group.key, kind, label: operation.label,
        conditionKeys: group.conditionKeys, observationWindow: frozen.observationWindow,
        expected: conditions.map(condition => ({ conditionKey: condition!.key, measurement: condition!.measurement, value: condition!.expectedValue, unit: ["operation", "resource_before", "resource_after"].includes(condition!.measurement) && kind === "self_resource" ? unit : null })),
        simulation: { sampleKey: sample.key, stepKey: event.stepKey, ruleKey, supportingClaimKeys: [...event.claimKeys], priorStepKeys: [...event.causes.priorStepKeys] },
        reviewPrerequisites: { scopeConditionKeys: scopeKeys, actualTimeConditionKeys: timeKeys }, premise };
      items.push(point);
      const affected = new Set([event.stepKey]);
      for (const tick of sample.ticks) if (tick.event && tick.event.causes.priorStepKeys.some(key => affected.has(key))) affected.add(tick.event.stepKey);
      affected.delete(event.stepKey);
      successors.set(point.key, [...affected]);
    }
  }
  const reviews = outcomes.history.map(receipt => ({ observationKey: receipt.key, items: items.filter(point => point.targetKey === receipt.targetKey).flatMap(point => reviewFormalWatchpoint(point, outcomes.targets.find(target => target.key === point.targetKey)!, receipt, successors.get(point.key) ?? [])) }));
  return formalRunWatchpointsSchema.parse({ version: "formal-run-watchpoints-v1", status: "available", items, reviews, coverageLimitations: [...coverage] });
}
