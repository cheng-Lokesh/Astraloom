import { z } from "zod";
import { digitalLifeSafeDescription, digitalLifeSafeText } from "@/lib/digital-life/model";
import { formalRunWatchpointsSchema } from "./watchpoint-contracts";

const value = z.union([z.boolean(), z.number().finite().min(0).max(1_000_000), z.enum(["negative", "neutral", "positive", "planned", "active", "fulfilled", "cancelled"]), z.null()]);
export const outcomeCalibrationSelectionSchema = z.object({ version: z.literal(1), correction_keys: z.array(z.string().regex(/^correction-v1-[a-f0-9]{64}$/)).min(1).max(6), confirmed: z.literal(true) }).strict().refine(v => new Set(v.correction_keys).size === v.correction_keys.length);
export type OutcomeCalibrationSelection = z.infer<typeof outcomeCalibrationSelectionSchema>;
export const formalOutcomeInputSchema = z.object({
  target_key: z.string().regex(/^target-[1-9]\d*$/), observed: z.enum(["occurred", "did_not_occur", "uncertain"]),
  occurred_at: z.string().datetime({ offset: true }).optional(), evidence_summary: digitalLifeSafeText.max(160),
  uncertainty: z.enum(["low", "medium", "high"]), confirmed_user_observation: z.literal(true),
  observations: z.array(z.object({ key: z.string().regex(/^condition-[1-9]\d*$/), value, occurred_at:z.string().datetime({offset:true}).optional() }).strict()).max(32),
  correction: z.object({ rule_key: z.string().regex(/^rule-[1-9]\d*$/), confirmed_for_next_run: z.literal(true) }).strict().optional(),
  idempotency_key: z.string().uuid(),
}).strict().superRefine((v,c) => {
  if ((v.observed === "occurred") !== (v.occurred_at !== undefined)) c.addIssue({code:"custom",message:"occurrence time must match status"});
  if (new Set(v.observations.map(x=>x.key)).size !== v.observations.length) c.addIssue({code:"custom",message:"duplicate observation condition"});
});
export type FormalOutcomeInput = z.infer<typeof formalOutcomeInputSchema>;
export const formalOutcomeConditionSchema = z.object({ key:z.string(), label:digitalLifeSafeDescription, kind:z.enum(["request_information","allocate_resource","update_relation_signal","update_commitment","scope_confirmation"]), expectedValue:value, ruleKey:z.string().nullable(), correctable:z.boolean(),requiresTime:z.boolean(),measurement:z.enum(["operation","resource_before","resource_after","event_count","tick_count","scope_confirmation","actor_scope","resource_scope","relationship_scope","response_source"]),actorLabel:digitalLifeSafeText.nullable(),resourceLabel:digitalLifeSafeText.nullable(),sequence:z.number().int().nonnegative() }).strict();
export const formalRealityCriteriaVersionSchema = z.enum(["formal-reality-criteria-v1", "formal-reality-criteria-v2"]);
export const formalOutcomeReviewSchema = z.object({kind:z.enum(["resource","relationship_resource_chain"]),title:digitalLifeSafeText,stepKeys:z.array(z.string().regex(/^step-[1-9]\d*$/)).min(1).max(32),groups:z.array(z.object({key:z.string().regex(/^review-group-[1-9]\d*$/),label:digitalLifeSafeText,conditionKeys:z.array(z.string().regex(/^condition-[1-9]\d*$/)).min(1).max(32)}).strict()).min(1).max(32)}).strict();
export const formalCriteriaComparisonSchema=z.object({status:z.enum(["matched","different","unknown","not_recorded"]),differences:z.array(z.string().regex(/^condition-[1-9]\d*$/)).max(32)}).strict();
const conditionKey=z.string().regex(/^condition-[1-9]\d*$/);
const correctionRequirementSchema=z.object({ruleKey:z.string().regex(/^rule-[1-9]\d*$/),conditionKey,requiredTrueConditionKeys:z.array(conditionKey).min(1).max(32),requestConditionKey:conditionKey.nullable()}).strict();
export const formalOutcomeTargetSchema = z.object({key:z.string(),label:digitalLifeSafeText,status:z.enum(["observable","not_observable"]),reason:digitalLifeSafeText.nullable(),observationWindow:z.object({startAt:z.string(),horizonEnd:z.string()}).strict(),canRecordDidNotOccur:z.boolean(),canRecordTypedObservation:z.boolean(),correctionAllowed:z.boolean(),conditions:z.array(formalOutcomeConditionSchema).max(32),criteriaStatus:z.enum(["available","not_recorded"]),criteriaVersion:formalRealityCriteriaVersionSchema.optional(),review:formalOutcomeReviewSchema.optional(),correctionRequirements:z.array(correctionRequirementSchema).max(32).optional()}).strict().superRefine((target,ctx)=>{
  const requirements=target.correctionRequirements;if(!requirements)return;
  if(target.criteriaVersion!=="formal-reality-criteria-v2"||target.criteriaStatus!=="available"||new Set(requirements.map(r=>r.ruleKey)).size!==requirements.length)ctx.addIssue({code:"custom",message:"Invalid correction scope"});
  for(const requirement of requirements){
    const operation=target.conditions.find(c=>c.key===requirement.conditionKey),request=target.conditions.find(c=>c.key===requirement.requestConditionKey);
    if(!operation?.correctable||operation.measurement!=="operation"||operation.ruleKey!==requirement.ruleKey||new Set(requirement.requiredTrueConditionKeys).size!==requirement.requiredTrueConditionKeys.length||requirement.requiredTrueConditionKeys.some(key=>{const c=target.conditions.find(c=>c.key===key);return !c||c.kind!=="scope_confirmation"||c.expectedValue!==true;})||(requirement.requestConditionKey!==null&&(!request||request.kind!=="request_information"||request.measurement!=="operation")))ctx.addIssue({code:"custom",message:"Invalid correction condition reference"});
  }
});
export type FormalOutcomeTarget = z.infer<typeof formalOutcomeTargetSchema>;
export const formalOutcomeProjectionSchema = z.object({
  watchpoints:formalRunWatchpointsSchema.optional(),
  lockStatus:z.enum(["available","historical_lock_not_recorded"]),assessedAt:z.string(),targets:z.array(formalOutcomeTargetSchema),
  history:z.array(z.object({key:z.string(),targetKey:z.string(),observed:z.enum(["occurred","did_not_occur","uncertain"]),recordedAt:z.string(),occurredAt:z.string().nullable(),source:z.literal("user_observation"),evidenceSummary:digitalLifeSafeText,uncertainty:z.enum(["low","medium","high"]),backtestStatus:z.enum(["scored","insufficient_data","not_observable","historical_lock_not_recorded"]),correctionAvailable:z.boolean(),observations:z.array(z.object({key:z.string(),value,occurredAt:z.string().nullable()}).strict()).max(32),criteriaComparison:formalCriteriaComparisonSchema}).strict()),
  calibration:z.object({status:z.enum(["insufficient_data","calibrated"]),sampleCount:z.number().int().nonnegative(),minimumSampleSize:z.literal(5)}).strict(),
}).strict().superRefine((projection, ctx) => {
  const watchpoints = projection.watchpoints;
  // Legacy readers retain their existing observation contract. A present DTO must be coherent.
  if (!watchpoints) return;
  const reject = (message: string) => ctx.addIssue({ code: "custom", path: ["watchpoints"], message });
  const unique = (keys: string[]) => new Set(keys).size === keys.length;
  const ordered = (left: string[], right: string[]) => left.length === right.length && left.every((key, index) => key === right[index]);
  if (!unique(watchpoints.coverageLimitations)) reject("Duplicate watchpoint coverage limitation");
  if (watchpoints.status !== "available") {
    if (watchpoints.items.length || watchpoints.reviews.length || !watchpoints.coverageLimitations.length) reject("Unavailable watchpoints must carry only coverage limitations");
    return;
  }
  if (projection.lockStatus !== "available" || !watchpoints.items.length) reject("Available watchpoints require a locked supported target");
  if (!unique(projection.targets.map(target => target.key)) || !unique(projection.history.map(receipt => receipt.key))
    || !unique(watchpoints.items.map(point => point.key)) || !unique(watchpoints.reviews.map(review => review.observationKey))) reject("Duplicate watchpoint projection reference");
  const targets = new Map(projection.targets.map(target => [target.key, target]));
  const points = new Map(watchpoints.items.map(point => [point.key, point]));
  const receipts = new Map(projection.history.map(receipt => [receipt.key, receipt]));
  const linkedTargets = new Set(watchpoints.items.map(point => point.targetKey));
  const signals = ["negative", "neutral", "positive"];
  const scopeMeasurements = ["scope_confirmation", "actor_scope", "resource_scope", "relationship_scope", "response_source"];
  for (const targetKey of linkedTargets) {
    const target = targets.get(targetKey);
    if (!target || target.criteriaStatus !== "available" || target.criteriaVersion !== "formal-reality-criteria-v2" || !target.review) {
      reject("Watchpoint target must have available v2 review criteria");
      continue;
    }
    const review = target.review, conditions = new Map(target.conditions.map(condition => [condition.key, condition]));
    if (!unique(target.conditions.map(condition => condition.key)) || !unique(review.stepKeys) || !unique(review.groups.map(group => group.key))) reject("Duplicate frozen target reference");
    if (review.groups.length < review.stepKeys.length || !ordered(review.groups.flatMap(group => group.conditionKeys), target.conditions.map(condition => condition.key))) reject("Frozen review groups must preserve the ordered target conditions");
    for (const [index, group] of review.groups.entries()) {
      const sequence = index < review.stepKeys.length ? index + 1 : 0;
      if (!unique(group.conditionKeys) || group.conditionKeys.some(key => {
        const condition = conditions.get(key);
        return !condition || condition.sequence !== sequence || sequence === 0 && !["event_count", "tick_count"].includes(condition.measurement);
      })) reject("Frozen review group does not match its ordered step");
    }
    for (const condition of target.conditions) {
      const expected = condition.expectedValue;
      const numeric = typeof expected === "number";
      const scope = scopeMeasurements.includes(condition.measurement);
      const operation = condition.measurement === "operation";
      if (!/^condition-[1-9]\d*$/.test(condition.key)
        || scope && (condition.kind !== "scope_confirmation" || expected !== true || condition.requiresTime)
        || ["resource_before", "resource_after", "event_count", "tick_count"].includes(condition.measurement) && (!numeric || condition.kind !== "allocate_resource")
        || ["event_count", "tick_count"].includes(condition.measurement) && (!Number.isInteger(expected) || condition.requiresTime)
        || operation && (condition.kind === "allocate_resource" ? !numeric : condition.kind === "request_information" ? expected !== true : condition.kind === "update_relation_signal" ? !signals.includes(String(expected)) : condition.kind === "scope_confirmation")
        || (operation || ["resource_before", "resource_after"].includes(condition.measurement)) && !condition.requiresTime) reject("Invalid typed frozen watchpoint condition");
    }
    const localPoints = watchpoints.items.filter(point => point.targetKey === targetKey);
    if (new Set(localPoints.map(point => point.simulation.sampleKey)).size !== 1 || !unique(localPoints.map(point => point.simulation.stepKey))) reject("Conflicting representative watchpoint steps");
  }
  for (const point of watchpoints.items) {
    const target = targets.get(point.targetKey), review = target?.review;
    if (!target || !review) continue;
    const conditions = new Map(target.conditions.map(condition => [condition.key, condition]));
    const stepIndex = review.stepKeys.indexOf(point.simulation.stepKey), group = review.groups[stepIndex];
    const local = point.conditionKeys.map(key => conditions.get(key));
    const operation = local.find(condition => condition?.measurement === "operation");
    if (stepIndex < 0 || !group || group.key !== point.reviewGroupKey || !ordered(point.conditionKeys, group.conditionKeys)
      || !unique(point.conditionKeys) || local.some(condition => !condition || condition.sequence !== stepIndex + 1)) reject("Watchpoint must bind its exact ordered step and review group");
    if (!operation || operation.kind !== { self_resource: "allocate_resource", information_request: "request_information", visible_response: "update_relation_signal" }[point.kind]
      || operation.correctable && operation.ruleKey !== point.simulation.ruleKey) reject("Watchpoint operation contradicts its target");
    const start = Date.parse(target.observationWindow.startAt), end = Date.parse(target.observationWindow.horizonEnd);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || Date.parse(point.observationWindow.startAt) !== start || Date.parse(point.observationWindow.horizonEnd) !== end) reject("Watchpoint observation window contradicts its target");
    if (!ordered(point.expected.map(expected => expected.conditionKey), point.conditionKeys) || point.expected.some(expected => {
      const condition = conditions.get(expected.conditionKey);
      return !condition || expected.measurement !== condition.measurement || expected.value !== condition.expectedValue;
    })) reject("Watchpoint expected values contradict their frozen conditions");
    const resourceValues = point.expected.filter(expected => ["operation", "resource_before", "resource_after"].includes(expected.measurement));
    if (point.kind === "self_resource" ? resourceValues.length !== 3 || resourceValues.some(expected => expected.unit === null || expected.unit !== resourceValues[0].unit) || point.expected.some(expected => !resourceValues.includes(expected) && expected.unit !== null) : point.expected.some(expected => expected.unit !== null)) reject("Watchpoint resource units are inconsistent");
    if (!unique(point.simulation.supportingClaimKeys) || !point.simulation.supportingClaimKeys.includes(`claim-${point.targetKey.slice(7)}`)
      || !unique(point.simulation.priorStepKeys) || point.simulation.priorStepKeys.some(key => { const index = review.stepKeys.indexOf(key); return index < 0 || index >= stepIndex; })) reject("Invalid public simulation step or claim reference");
    const requirement = target.correctionRequirements?.find(item => item.conditionKey === operation?.key && item.ruleKey === point.simulation.ruleKey);
    const scopeKeys = point.kind === "visible_response" ? requirement?.requiredTrueConditionKeys : local.filter(condition => condition?.kind === "scope_confirmation").map(condition => condition!.key);
    const timeKeys = point.kind === "visible_response" ? requirement?.requestConditionKey && operation ? [requirement.requestConditionKey, operation.key] : undefined : local.filter(condition => condition?.requiresTime).map(condition => condition!.key);
    if (!scopeKeys || !timeKeys || !ordered(point.reviewPrerequisites.scopeConditionKeys, scopeKeys) || !ordered(point.reviewPrerequisites.actualTimeConditionKeys, timeKeys)
      || !unique(point.reviewPrerequisites.scopeConditionKeys) || !unique(point.reviewPrerequisites.actualTimeConditionKeys)
      || point.reviewPrerequisites.scopeConditionKeys.some(key => { const condition = conditions.get(key); return condition?.kind !== "scope_confirmation" || condition.expectedValue !== true; })
      || point.reviewPrerequisites.actualTimeConditionKeys.some(key => !conditions.get(key)?.requiresTime)) reject("Watchpoint prerequisites contradict their typed conditions");
    const premise = point.premise;
    if (point.kind === "visible_response") {
      const request = premise?.kind === "response_assumption" ? conditions.get(premise.requestConditionKey) : undefined;
      if (premise?.kind !== "response_assumption" || premise.conditionKey !== operation?.key || premise.expectedSignal !== operation?.expectedValue
        || premise.requestConditionKey !== requirement?.requestConditionKey || request?.kind !== "request_information" || request.measurement !== "operation" || request.expectedValue !== true || request.sequence >= (operation?.sequence ?? 0)) reject("Visible response premise contradicts its exact request");
    } else if (premise) {
      const before = premise.kind === "resource_balance" ? conditions.get(premise.conditionKey) : undefined;
      if (point.kind !== "self_resource" || premise.kind !== "resource_balance" || before?.measurement !== "resource_before" || !point.conditionKeys.includes(before.key)
        || premise.operationConditionKey !== operation?.key || premise.unit !== resourceValues[0]?.unit) reject("Resource guard premise contradicts its own pre-action balance");
    }
  }
  if (!ordered(watchpoints.reviews.map(review => review.observationKey), projection.history.map(receipt => receipt.key))) reject("Watchpoint reviews must bind each saved receipt independently");
  for (const receipt of projection.history) {
    const target = targets.get(receipt.targetKey), conditions = new Map(target?.conditions.map(condition => [condition.key, condition]));
    if (!target || !unique(receipt.observations.map(observation => observation.key)) || !unique(receipt.criteriaComparison.differences)
      || receipt.criteriaComparison.differences.some(key => !conditions.has(key)) || receipt.observations.some(observation => {
        const condition = conditions.get(observation.key);
        if (!condition) return true;
        if (observation.value === null) return false;
        return typeof observation.value !== typeof condition.expectedValue || typeof observation.value === "string" && (condition.kind === "update_relation_signal" ? !signals.includes(observation.value) : !["planned", "active", "fulfilled", "cancelled"].includes(observation.value));
      })) reject("Saved observation references contradict their own target");
  }
  for (const review of watchpoints.reviews) {
    const receipt = receipts.get(review.observationKey), target = receipt ? targets.get(receipt.targetKey) : undefined;
    const assessments = new Set<string>();
    for (const assessment of review.items) {
      const point = points.get(assessment.watchpointKey), stepKeys = target?.review?.stepKeys ?? [];
      const stepIndex = point ? stepKeys.indexOf(point.simulation.stepKey) : -1;
      const identity = `${assessment.watchpointKey}:${assessment.assessmentKind}`;
      if (!receipt || !point || point.targetKey !== receipt.targetKey || assessments.has(identity) || !unique(assessment.conditionKeys) || !unique(assessment.affectedStepKeys)
        || assessment.conditionKeys.some(key => !point.conditionKeys.includes(key)) || assessment.affectedStepKeys.some(key => stepKeys.indexOf(key) <= stepIndex)
        || assessment.status !== "needs_review" && assessment.affectedStepKeys.length
        || assessment.assessmentKind === "response_assumption" && point.premise?.kind !== "response_assumption"
        || assessment.assessmentKind === "resource_guard" && point.premise?.kind !== "resource_balance"
        || assessment.assessmentKind === "recorded_condition" && point.kind === "visible_response") reject("Watchpoint assessment references contradict their own receipt");
      assessments.add(identity);
    }
    for (const point of watchpoints.items.filter(point => point.targetKey === receipt?.targetKey)) {
      const kinds = point.premise?.kind === "response_assumption" ? ["response_assumption"] : point.premise?.kind === "resource_balance" ? ["recorded_condition", "resource_guard"] : ["recorded_condition"];
      if (kinds.some(kind => !assessments.has(`${point.key}:${kind}`))) reject("Missing watchpoint assessment for saved receipt");
    }
  }
});
export type FormalOutcomeProjection = z.infer<typeof formalOutcomeProjectionSchema>;
export const formalCalibrationContextSchema = z.object({ status:z.enum(["available","current_graph_required"]),profileRevision:z.number().int().nonnegative(),corrections:z.array(z.object({key:z.string().regex(/^correction-v1-[a-f0-9]{64}$/),label:digitalLifeSafeText,evidenceSummary:digitalLifeSafeText,ruleKey:z.string(),kind:z.enum(["allocate_resource","update_relation_signal"]),previousValue:value,nextValue:value,version:z.literal(1),status:z.enum(["eligible","incompatible"]),reason:digitalLifeSafeText.nullable(),sourceRunId:z.string().uuid().optional(),recordedAt:z.string().datetime({offset:true}).optional()}).strict()) }).strict();
export type FormalCalibrationContext = z.infer<typeof formalCalibrationContextSchema>;
