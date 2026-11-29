import { z } from "zod";

// Deliberately browser-safe: this DTO contains no replay, Core or server imports.
const unsafe = /[\u0000-\u001f\u007f-\u009f]|[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\b(?:raw\s+scenario|trace(?:[_ -]?id)?|token|secret|password|api[_ -]?key|private\s+key|bearer)\b|[a-z]:[\\/]|(?:https?|file):\/\/|(?:world_event_v2_|agent_definition_v2_|world_resource_v2_|world_variable_v2_|world_relation_v2_|trajectory_v2_|transition_command_v2_)/i;
const text = z.string().trim().min(1).max(2_000).refine(value => !unsafe.test(value));
const key = (prefix: string) => z.string().regex(new RegExp(`^${prefix}-[1-9]\\d*$`));
const condition = key("condition");
const value = z.union([z.boolean(), z.number().finite().min(0).max(1_000_000), z.enum(["negative", "neutral", "positive", "planned", "active", "fulfilled", "cancelled"]), z.null()]);
const premise = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("resource_balance"), conditionKey: condition, operationConditionKey: condition, comparison: z.enum(["gte", "lte"]), threshold: z.number().finite().nonnegative(), unit: text }).strict(),
  z.object({ kind: z.literal("response_assumption"), conditionKey: condition, requestConditionKey: condition, expectedSignal: z.enum(["negative", "neutral", "positive"]) }).strict(),
]);
export const formalWatchpointSchema = z.object({
  key: key("watchpoint"), targetKey: key("target"), reviewGroupKey: key("review-group"),
  kind: z.enum(["self_resource", "information_request", "visible_response"]), label: text,
  conditionKeys: z.array(condition).min(1).max(32),
  observationWindow: z.object({ startAt: z.string().datetime({ offset: true }), horizonEnd: z.string().datetime({ offset: true }) }).strict(),
  expected: z.array(z.object({ conditionKey: condition, measurement: z.enum(["operation", "resource_before", "resource_after", "event_count", "tick_count", "scope_confirmation", "actor_scope", "resource_scope", "relationship_scope", "response_source"]), value, unit: text.nullable() }).strict()).min(1).max(32),
  simulation: z.object({ sampleKey: z.string().regex(/^sample-[1-3]$/), stepKey: key("step"), ruleKey: key("rule").nullable(), supportingClaimKeys: z.array(key("claim")).min(1).max(100), priorStepKeys: z.array(key("step")).max(6) }).strict(),
  reviewPrerequisites: z.object({ scopeConditionKeys: z.array(condition).max(32), actualTimeConditionKeys: z.array(condition).max(32) }).strict(),
  premise: premise.nullable(),
}).strict();
export type FormalWatchpoint = z.infer<typeof formalWatchpointSchema>;

export const formalWatchpointReviewSchema = z.object({
  watchpointKey: key("watchpoint"), assessmentKind: z.enum(["recorded_condition", "resource_guard", "response_assumption"]),
  status: z.enum(["unknown", "consistent", "needs_review"]),
  reason: z.enum(["observation_incomplete", "scope_unconfirmed", "time_unconfirmed", "request_unconfirmed", "response_source_unconfirmed", "actual_order_invalid", "resource_time_mismatch", "condition_matches", "condition_differs", "resource_guard_satisfied", "resource_guard_not_satisfied", "visible_response_matches", "visible_response_differs"]),
  conditionKeys: z.array(condition).max(32), affectedStepKeys: z.array(key("step")).max(6),
}).strict();
export type FormalWatchpointReview = z.infer<typeof formalWatchpointReviewSchema>;
export const formalRunWatchpointsSchema = z.object({
  version: z.literal("formal-run-watchpoints-v1"), status: z.enum(["available", "not_recorded", "unsupported"]),
  items: z.array(formalWatchpointSchema).max(192),
  reviews: z.array(z.object({ observationKey: key("observation"), items: z.array(formalWatchpointReviewSchema).max(384) }).strict()),
  coverageLimitations: z.array(z.enum(["historical_lock_not_recorded", "frozen_criteria_not_recorded", "legacy_criteria_unsupported", "no_supported_frozen_targets", "unsupported_guard_scope", "other_action_kinds_not_covered"])).max(6),
}).strict();
export type FormalRunWatchpoints = z.infer<typeof formalRunWatchpointsSchema>;
