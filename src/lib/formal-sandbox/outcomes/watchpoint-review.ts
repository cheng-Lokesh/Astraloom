import type { FormalOutcomeProjection, FormalOutcomeTarget } from "./contracts";
import type { FormalWatchpoint, FormalWatchpointReview } from "./watchpoint-contracts";

type Observation = FormalOutcomeProjection["history"][number];
type Reason = FormalWatchpointReview["reason"];

/** One receipt is the complete authority for an assessment; no history lookup occurs here. */
export function reviewFormalWatchpoint(point: FormalWatchpoint, target: FormalOutcomeTarget, receipt: Observation, successors: string[]): FormalWatchpointReview[] {
  const actual = new Map(receipt.observations.map(item => [item.key, item]));
  const conditions = new Map(target.conditions.map(item => [item.key, item]));
  const known = (key: string) => actual.get(key)?.value !== null && actual.get(key)?.value !== undefined;
  const time = (key: string): number | null => {
    const entry = actual.get(key), timestamp = entry?.occurredAt ? Date.parse(entry.occurredAt) : NaN;
    if (!known(key) || !Number.isFinite(timestamp) || !Number.isFinite(Date.parse(receipt.recordedAt))
      || timestamp < Date.parse(point.observationWindow.startAt) || timestamp > Math.min(Date.parse(point.observationWindow.horizonEnd), Date.parse(receipt.recordedAt))) return null;
    return timestamp;
  };
  const item = (assessmentKind: FormalWatchpointReview["assessmentKind"], status: FormalWatchpointReview["status"], reason: Reason, conditionKeys = point.conditionKeys): FormalWatchpointReview => ({
    watchpointKey: point.key, assessmentKind, status, reason, conditionKeys,
    // These are recorded simulation successors, never a statement about future reality.
    affectedStepKeys: status === "needs_review" ? successors : [],
  });
  const scopeFailure = (): Reason | null => {
    for (const key of point.reviewPrerequisites.scopeConditionKeys) {
      if (actual.get(key)?.value !== true) return conditions.get(key)?.measurement === "response_source" ? "response_source_unconfirmed" : "scope_unconfirmed";
    }
    return null;
  };
  if (point.premise?.kind === "response_assumption") {
    const premise = point.premise, request = actual.get(premise.requestConditionKey);
    if (request?.value !== true) return [item("response_assumption", "unknown", "request_unconfirmed")];
    const missingScope = scopeFailure();
    if (missingScope) return [item("response_assumption", "unknown", missingScope)];
    const askedAt = time(premise.requestConditionKey), repliedAt = time(premise.conditionKey);
    if (askedAt === null || repliedAt === null) return [item("response_assumption", "unknown", "time_unconfirmed")];
    if (askedAt >= repliedAt) return [item("response_assumption", "unknown", "actual_order_invalid")];
    const signal = actual.get(premise.conditionKey)?.value;
    if (!["positive", "neutral", "negative"].includes(String(signal))) return [item("response_assumption", "unknown", "observation_incomplete")];
    return [item("response_assumption", signal === premise.expectedSignal ? "consistent" : "needs_review", signal === premise.expectedSignal ? "visible_response_matches" : "visible_response_differs", [premise.conditionKey])];
  }

  const results: FormalWatchpointReview[] = [];
  const missingScope = scopeFailure();
  const invalidTime = point.reviewPrerequisites.actualTimeConditionKeys.some(key => {
    const condition = conditions.get(key), entry = actual.get(key);
    return known(key) && !(condition?.kind === "request_information" && entry?.value === false) && time(key) === null;
  });
  const different = point.conditionKeys.filter(key => known(key) && actual.get(key)!.value !== conditions.get(key)?.expectedValue);
  const resourceTimes = point.kind === "self_resource" ? ["resource_before", "operation", "resource_after"].map(measurement => {
    const condition = point.expected.find(item => item.measurement === measurement);
    return condition ? time(condition.conditionKey) : null;
  }).filter((timestamp): timestamp is number => timestamp !== null) : [];
  const reversed = resourceTimes.some((timestamp, index) => index > 0 && timestamp < resourceTimes[index - 1]);
  if (missingScope) results.push(item("recorded_condition", "unknown", missingScope));
  else if (invalidTime) results.push(item("recorded_condition", "unknown", "time_unconfirmed"));
  else if (reversed) results.push(item("recorded_condition", "unknown", "actual_order_invalid"));
  else if (different.length) results.push(item("recorded_condition", "needs_review", "condition_differs", different));
  else if (point.conditionKeys.some(key => !known(key))) results.push(item("recorded_condition", "unknown", "observation_incomplete"));
  else results.push(item("recorded_condition", "consistent", "condition_matches"));

  if (point.premise?.kind === "resource_balance") {
    const premise = point.premise, keys = [premise.conditionKey, premise.operationConditionKey];
    if (missingScope) results.push(item("resource_guard", "unknown", missingScope, keys));
    else if (typeof actual.get(premise.conditionKey)?.value !== "number" || typeof actual.get(premise.operationConditionKey)?.value !== "number") results.push(item("resource_guard", "unknown", "observation_incomplete", keys));
    else {
      const beforeAt = time(premise.conditionKey), actionAt = time(premise.operationConditionKey);
      if (beforeAt === null || actionAt === null) results.push(item("resource_guard", "unknown", "time_unconfirmed", keys));
      else if (beforeAt !== actionAt) results.push(item("resource_guard", "unknown", "resource_time_mismatch", keys));
      else {
        const balance = actual.get(premise.conditionKey)!.value as number;
        const satisfied = premise.comparison === "gte" ? balance >= premise.threshold : balance <= premise.threshold;
        results.push(item("resource_guard", satisfied ? "consistent" : "needs_review", satisfied ? "resource_guard_satisfied" : "resource_guard_not_satisfied", keys));
      }
    }
  }
  return results;
}
