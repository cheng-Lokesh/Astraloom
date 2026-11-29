import { z } from "zod";
import { createHash } from "node:crypto";
import { freezeDefaultPlanning } from "@/lib/formal-planning";
import { digitalLifeModelSchema } from "@/lib/digital-life/model";
import { projectDigitalLifeModel, safeDigitalLifeModelSchema } from "@/lib/digital-life/projection";
import { projectEnvironmentConditions } from "@/lib/digital-life/environment-projection";
import { safeEnvironmentConditionSchema } from "@/lib/digital-life/environment-contracts";
import { guardObservationsSchema, projectGuardObservations } from "@/lib/digital-life/guard-observations";
import { createStableAgentWorldIdFactoryV2 } from "@/lib/v2/agent-world/ids";
import { validateWorldV2 } from "@/lib/v2/agent-world/validation";
import { parseFrozenSymbolicLens, projectFrozenSymbolicLens, runSymbolicLensSchema, safeRunSymbolicLensSchema } from "./symbolic-lens";
import { frozenDefaultPlanningEnvelopeSchema } from "@/lib/formal-planning/contracts";
import { planningProposalTraceSchema } from "@/lib/formal-planning/proposals";
import { projectDefaultPlanning, safeDefaultPlanningSchema } from "@/lib/formal-planning/projection";
import type { WorldStateV2 } from "@/lib/v2/agent-world/types";
import { safeSimulationTimelineSchema } from "./timeline-contracts";
import { projectFormalSandboxTimeline, validateRecordedTimelineAnalysis } from "./timeline-projection.server";
import { safeUsedCorrectionsSchema } from "./outcomes/used-corrections-contracts";
import { projectUsedCorrections, usedCorrectionSourceRunId, type UsedCorrectionProjectionOptions } from "./outcomes/used-corrections.server";

import { LIFE_MODEL_DOMAIN_ENTRY_PREFIX, listRealityProfileEntries, realityProfileDraftSchema } from "@/lib/reality-profile/profile";

const ordinal = (prefix: string, index: number) => `${prefix}-${index + 1}`;
const unsafeVisibleText = /[\u0000-\u001f\u007f-\u009f]|[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\b(?:raw\s+scenario|trace(?:[_ -]?id)?|internal(?:[_ -]?key|\s+evidence\s+ref)?|token|secret|password|api[_ -]?key|private\s+key|bearer)\b/i;
const safeText = z.string().trim().min(1).max(2_000).refine((value) => !unsafeVisibleText.test(value));
const reference = z.string().min(1);
const realityProfileSnapshotSchema = z.object({
  ownerId: z.string().uuid(),
  seedContextId: z.string().uuid(),
  profileId: z.string().uuid().nullable(),
  revision: z.number().int().nonnegative(),
  profile: realityProfileDraftSchema,
}).strict();
const structuredResourceSchema = z.object({
  key: z.string().regex(/^resource-[1-9]\d*$/),
  label: safeText,
  resourceType: z.enum(["time", "budget", "position_availability", "information"]),
  available: z.number().finite().min(0),
  unit: safeText,
  minimum: z.number().finite().min(0),
  maximum: z.number().finite().min(0),
  usePerTick: z.number().finite().positive().nullable(),
  classification: z.enum(["fact", "assumption"]),
  evidenceSummary: safeText,
}).strict();
const profileFactSchema = z.object({ key: z.string().regex(/^fact-[1-9]\d*$/), label: safeText, statement: safeText, evidenceSummary: safeText }).strict();
const profileAssumptionSchema = z.object({ key: z.string().regex(/^assumption-[1-9]\d*$/), label: safeText, statement: safeText, evidenceSummary: safeText }).strict();
const profileUnknownSchema = z.object({ key: z.string().regex(/^unknown-[1-9]\d*$/), label: safeText }).strict();
const agentSchema = z.object({ id: reference, displayName: safeText, actorType: z.enum(["self", "third_party", "organization"]), evidenceRefs: z.array(z.string()).min(1) }).passthrough();
const relationSchema = z.object({ id: reference, fromAgentId: reference, toAgentId: reference, relationshipType: safeText, evidenceRefs: z.array(z.string()).min(1) }).passthrough();
const eventSchema = z.object({ id: reference, eventType: safeText, actorId: reference.optional(), targetEntityIds: z.array(reference).optional(), targetRelationIds: z.array(reference).optional(), causalRealEvidenceIds: z.array(reference).optional(), priorWorldEventIds: z.array(reference).optional(), deltas: z.array(z.object({ valueType: z.string(), path: z.string(), before: z.unknown(), after: z.unknown() }).passthrough()).optional() }).passthrough();
const claimSchema = z.object({ id: reference, statement: safeText, uncertaintyStatement: safeText, simulationEventIds: z.array(reference).min(1), realEvidenceIds: z.array(reference).optional() }).passthrough();
const worldVariableSnapshotSchema = z.discriminatedUnion("variableType", [
  z.object({ id: reference, variableType: z.literal("enum"), key: z.string().trim().min(1).max(200), value: safeText, allowedValues: z.array(safeText).min(1).max(16), provisional: z.boolean() }).passthrough(),
  z.object({ id: reference, variableType: z.literal("number"), key: z.string().trim().min(1).max(200), value: z.number().finite(), unit: safeText, min: z.number().finite(), max: z.number().finite(), provisional: z.boolean() }).passthrough(),
]);
const worldSnapshotSchema = z.object({
  agentDefinitions: z.array(z.object({ id: reference, displayName: safeText }).passthrough()).max(50),
  entities: z.array(z.object({ id: reference, agentDefinitionId: reference.optional() }).passthrough()).max(200),
  relations: z.array(z.object({ id: reference, fromEntityId: reference, toEntityId: reference, provenance: z.object({ realEvidenceIds: z.array(reference).optional(), assumptionIds: z.array(reference).optional(), provisional: z.boolean().optional(), visible: z.literal(true).optional() }).passthrough().optional() }).passthrough()).max(500).optional(),
  resources: z.array(z.object({ id: reference, resourceType: z.enum(["time", "budget", "position_availability", "information"]), label: safeText, available: z.number().finite().min(0), unit: safeText, min: z.number().finite().min(0), max: z.number().finite().min(0) }).passthrough()).max(8).optional(),
  constraints: z.array(z.object({ id: reference, constraintType: z.literal("deadline"), target: z.object({ type: z.literal("resource"), id: reference }).strict(), rule: z.object({ kind: z.literal("before_time"), value: z.string().datetime({ offset: true }) }).strict() }).passthrough()).max(8).optional(),
  externalVariables: z.array(worldVariableSnapshotSchema).max(16).optional(),
}).passthrough();
const pathBundleSchema = z.object({
  policyFingerprint: z.string().regex(/^[a-f0-9]{24}$/).optional(),
  defaultPlanningSnapshot: frozenDefaultPlanningEnvelopeSchema.optional(),
  defaultPlanningTraces: z.array(z.object({ trajectoryId: reference, trace: z.array(planningProposalTraceSchema).max(48) }).strict()).max(3).optional(),
  symbolicLensSnapshot: runSymbolicLensSchema.optional(),
  forecastTiming: z.object({ persistedAt: z.string().datetime({ offset: true }).optional(), acceptedAt: z.string().datetime({ offset: true }), boundaryAt: z.string().datetime({ offset: true }), lockedAt: z.string().datetime({ offset: true }), generatedPersistedAt: z.string().datetime({ offset: true }), simulationStartAt: z.string().datetime({ offset: true }) }).strict().optional(),
  inputSnapshot: z.object({ ownerId: z.string().uuid().optional(), seedContextId: z.string().uuid().optional(), realityProfileSnapshot: realityProfileSnapshotSchema.optional(), digitalLifeModel: digitalLifeModelSchema.optional(), activePathKey: z.string().optional(), agents: z.array(agentSchema).min(1).max(50), edges: z.array(relationSchema).max(200) }).passthrough(),
  sourceBoundary: z.object({ evidenceLedger: z.object({ items: z.array(z.object({ id: reference, statement: z.string().trim().min(1).max(4_000) }).passthrough()).max(200) }).passthrough().optional(), assumptionLedger: z.object({ assumptions: z.array(z.object({ statement: z.string().trim().min(1).max(2_000) }).passthrough()).max(200) }).passthrough().optional() }).passthrough().optional(),
  worldSnapshots: z.array(worldSnapshotSchema).max(500).optional(),
  events: z.array(eventSchema).min(1).max(500),
  claims: z.array(claimSchema).min(1).max(100),
  report: z.object({ claimIds: z.array(reference).min(1).max(100) }).passthrough(),
}).passthrough();

const strategyBundleSchema = pathBundleSchema.extend({
  runtimePath: z.array(reference).length(7), causalFingerprint: z.string().regex(/^[a-f0-9]{24}$/),
  symbolicLensSnapshot: runSymbolicLensSchema,
  trajectoryAnalysis: z.record(z.string(), z.unknown()).optional(),
  forecastLockReference: z.object({ streamId: reference, version: z.number().int().positive() }).strict(),
  forecastPersistenceHistory: z.array(z.record(z.string(), z.unknown())).length(1).optional(),
  frozenRealityCriteria:z.record(z.string(),z.unknown()).optional(),
  versions: z.object({ runtime: z.literal("formal-account-sandbox-m1-v1"), schema: z.literal("formal-run-bundle-m1-v1"), world: reference, trajectory: z.literal("trajectory-engine-v2-stage-4"), analysis: reference }).strict(),
}).strict();
const bundleSchema = pathBundleSchema.extend({ strategyPaths: z.object({ version: z.literal("digital-life-paths-v1"), paths: z.array(z.object({ key: z.string().regex(/^person-[1-9]\d*$/), label: safeText, bundle: strategyBundleSchema }).strict()).max(2) }).strict().optional() });

const baseSafeResultProjectionSchema = z.object({
  symbolicLens: safeRunSymbolicLensSchema,
  defaultPlanning: safeDefaultPlanningSchema.optional(),
  participants: z.array(z.object({ key: z.string().regex(/^person-[1-9]\d*$/), label: safeText, role: z.enum(["scenario decision maker", "frozen participant"]) }).strict()),
  relationships: z.array(z.object({ key: z.string().regex(/^relation-[1-9]\d*$/), fromPersonKey: z.string().regex(/^person-[1-9]\d*$/), toPersonKey: z.string().regex(/^person-[1-9]\d*$/), label: safeText }).strict()),
  facts: z.array(z.object({ key: z.string().regex(/^fact-[1-9]\d*$/), statement: safeText, boundary: z.literal("user_provided_fact") }).strict()),
  assumptions: z.array(z.object({ key: z.string().regex(/^assumption-[1-9]\d*$/), statement: safeText, boundary: z.literal("system_assumption") }).strict()),
  realityProfile: z.object({
    status: z.enum(["frozen", "not_recorded"]),
    revision: z.number().int().nonnegative().nullable(),
    facts: z.array(profileFactSchema),
    assumptions: z.array(profileAssumptionSchema),
    unknowns: z.array(profileUnknownSchema),
    structuredResources: z.array(structuredResourceSchema).max(8),
    structuredConstraints: z.array(z.object({
      key: z.string().regex(/^constraint-[1-9]\d*$/),
      label: safeText,
      resourceLabel: safeText,
      rule: z.object({ kind: z.literal("before_time"), value: z.string().datetime({ offset: true }) }).strict(),
      classification: z.enum(["fact", "assumption"]),
      evidenceSummary: safeText,
    }).strict()).max(8),
    worldVariables: z.array(z.object({
      key: z.string().regex(/^world-variable-[1-9]\d*$/),
      category: z.enum(["pressure", "external_variable"]),
      label: safeText,
      value: safeText,
      classification: z.enum(["fact", "assumption"]),
      evidenceSummary: safeText,
      state: z.enum(["static_without_explicit_rule", "not_recorded", "explicit_condition"]),
    }).strict()).max(16),
  }).strict(),
  resourceChanges: z.array(z.object({
    key: z.string().regex(/^change-[1-9]\d*$/),
    pathKey: z.string().regex(/^path-[1-9]\d*$/),
    label: safeText,
    before: z.number().finite().min(0),
    after: z.number().finite().min(0),
    unit: safeText,
    minimum: z.number().finite().min(0),
    maximum: z.number().finite().min(0),
    boundary: z.literal("simulation_change"),
  }).strict()).max(500),
  environmentConditions: z.array(safeEnvironmentConditionSchema).max(1).optional(),
  guardObservations: guardObservationsSchema.optional(),
  timeline: safeSimulationTimelineSchema.optional(),
  steps: z.array(z.object({ key: z.string().regex(/^step-[1-9]\d*$/), order: z.number().int().positive(), label: safeText, kind: z.literal("sandbox_simulation"), boundary: z.literal("simulation_step"), participantKeys: z.array(z.string().regex(/^person-[1-9]\d*$/)), relationshipKeys: z.array(z.string().regex(/^relation-[1-9]\d*$/)) }).strict()),
  claims: z.array(z.object({ key: z.string().regex(/^claim-[1-9]\d*$/), statement: safeText, uncertainty: safeText, boundary: z.literal("conditional_claim"), stepKeys: z.array(z.string().regex(/^step-[1-9]\d*$/)).min(1), supportingStepKeys: z.array(z.string().regex(/^step-[1-9]\d*$/)).min(1), participantKeys: z.array(z.string().regex(/^person-[1-9]\d*$/)), relationshipKeys: z.array(z.string().regex(/^relation-[1-9]\d*$/)) }).strict()),
}).strict();

const relationshipChangeSchema = z.object({ key: z.string().regex(/^relation-change-[1-9]\d*$/), stepKey: z.string().regex(/^step-[1-9]\d*$/), relationshipKey: z.string().regex(/^relation-[1-9]\d*$/), before: z.enum(["negative", "neutral", "positive"]), after: z.enum(["negative", "neutral", "positive"]), boundary: z.literal("simulation_change") }).strict();
const safePathProjectionSchema = baseSafeResultProjectionSchema.extend({ digitalLifeModel: safeDigitalLifeModelSchema, relationshipChanges: z.array(relationshipChangeSchema).max(500) }).strict();
export const safeResultProjectionSchema = safePathProjectionSchema.extend({ usedCorrections: safeUsedCorrectionsSchema.optional(), strategyPaths: z.array(z.object({ key: z.string().regex(/^path-[1-9]\d*$/), label: safeText, projection: safePathProjectionSchema }).strict()).max(2).default([]) }).strict();

export type SafeResultProjection = z.infer<typeof safeResultProjectionSchema>;

const unique = (values: readonly string[]) => new Set(values).size === values.length;
const directed = (from: string, to: string) => `${from}>${to}`;
const undirected = (left: string, right: string) => [left, right].sort().join("<>");
const canonicalValue = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonicalValue);
  if (value !== null && typeof value === "object") return Object.fromEntries(Object.entries(value).sort(([left], [right]) => left.localeCompare(right)).map(([key, item]) => [key, canonicalValue(item)]));
  return value;
};
const provenanceSignature = (value: Record<string, unknown> | undefined) => JSON.stringify(canonicalValue({
  ...(value ?? {}),
  realEvidenceIds: [...((value?.realEvidenceIds as string[] | undefined) ?? [])].sort(),
  assumptionIds: [...((value?.assumptionIds as string[] | undefined) ?? [])].sort(),
}));
// Match the formal runtime's code-point key order, not locale-dependent sorting.
function runtimeCanonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(runtimeCanonical).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map(key => `${JSON.stringify(key)}:${runtimeCanonical(record[key])}`).join(",")}}`;
}

function projectWorldVariables(
  entries: ReturnType<typeof listRealityProfileEntries>,
  snapshots: z.infer<typeof worldSnapshotSchema>[] | undefined,
  explicitVariableKeys?: Set<string>,
) {
  const profileVariables = entries.filter(({ key, field }) =>
    (key.startsWith("pressures.") || key.startsWith("externalVariables.")) && field.classification !== "unknown",
  );
  const worldVariablesBySnapshot = (snapshots ?? []).map((snapshot) => snapshot.externalVariables ?? []);

  // The v2 event-binding gate separately verifies every dynamic value and its controlled Event.
  if (explicitVariableKeys) return profileVariables.map(({ key, label, field }, index) => ({
    key: ordinal("world-variable", index), category: key.startsWith("pressures.") ? "pressure" as const : "external_variable" as const,
    label, value: field.value, classification: field.classification as "fact" | "assumption", evidenceSummary: field.evidenceSummary,
    state: explicitVariableKeys.has(key.startsWith("pressures.") ? `pressure-${key.split(".")[1]}` : `external-variable-${key.split(".")[1]}`) ? "explicit_condition" as const : "static_without_explicit_rule" as const,
  }));

  if (profileVariables.length === 0) {
    return worldVariablesBySnapshot.some((variables) => variables.length > 0) ? null : [];
  }

  const hasRecordedWorldVariables = worldVariablesBySnapshot.some((variables) => variables.length > 0);
  if (!hasRecordedWorldVariables) {
    return profileVariables.map(({ key, label, field }, index) => ({
      key: ordinal("world-variable", index),
      category: key.startsWith("pressures.") ? "pressure" as const : "external_variable" as const,
      label,
      value: field.value,
      classification: field.classification as "fact" | "assumption",
      evidenceSummary: field.evidenceSummary,
      state: "not_recorded" as const,
    }));
  }

  if (worldVariablesBySnapshot.some((variables) => variables.length !== profileVariables.length)) return null;
  const initialVariables = worldVariablesBySnapshot[0] ?? [];
  for (let index = 0; index < profileVariables.length; index += 1) {
    const profileVariable = profileVariables[index]!;
    const initial = initialVariables[index];
    if (!initial || initial.variableType !== "enum" || initial.value !== profileVariable.field.value || initial.allowedValues.length !== 1 || initial.allowedValues[0] !== profileVariable.field.value || initial.provisional !== (profileVariable.field.classification === "assumption")) return null;
    if (!unique(initialVariables.map((variable) => variable.id)) || !unique(initialVariables.map((variable) => variable.key))) return null;
    for (const variables of worldVariablesBySnapshot.slice(1)) {
      const later = variables[index];
      if (!later || later.variableType !== "enum" || later.id !== initial.id || later.key !== initial.key || later.value !== initial.value || later.allowedValues.length !== 1 || later.allowedValues[0] !== initial.allowedValues[0] || later.provisional !== initial.provisional) return null;
    }
  }

  return profileVariables.map(({ key, label, field }, index) => ({
    key: ordinal("world-variable", index),
    category: key.startsWith("pressures.") ? "pressure" as const : "external_variable" as const,
    label,
    value: field.value,
    classification: field.classification as "fact" | "assumption",
    evidenceSummary: field.evidenceSummary,
    state: "static_without_explicit_rule" as const,
  }));
}

export function projectFormalSandboxResult(rawBundle: unknown, options: UsedCorrectionProjectionOptions = {}): SafeResultProjection | null {
  const parsed = bundleSchema.safeParse(rawBundle);
  if (!parsed.success) return null;
  const bundle = parsed.data;
  try {
    if (bundle.symbolicLensSnapshot && "version" in bundle.symbolicLensSnapshot) {
      const owner = bundle.inputSnapshot.ownerId;
      const accepted = bundle.inputSnapshot.acceptedAt ?? bundle.inputSnapshot.startedAt;
      if (typeof owner !== "string" || typeof accepted !== "string") return null;
      parseFrozenSymbolicLens(bundle.symbolicLensSnapshot, owner, accepted);
      if (bundle.forecastTiming && Date.parse(bundle.forecastTiming.acceptedAt) !== Date.parse(accepted)) return null;
    }
  } catch { return null; }
  const symbolicLens = projectFrozenSymbolicLens(bundle.symbolicLensSnapshot);
  const digitalLifeModel = projectDigitalLifeModel(bundle.inputSnapshot.digitalLifeModel, bundle.inputSnapshot);
  if (!digitalLifeModel) return null;
  const frozenModel = bundle.inputSnapshot.digitalLifeModel;
  const guardObservations = frozenModel?.version === "digital-life-model-v3" ? projectGuardObservations(bundle) : undefined;
  if (guardObservations === null) return null;
  if (frozenModel && (!(bundle.worldSnapshots?.length) || bundle.worldSnapshots.some(world => !validateWorldV2(world).ok))) return null;
  const environmentConditions = frozenModel && frozenModel.version !== "digital-life-model-v1" ? projectEnvironmentConditions(bundle) : undefined;
  if (environmentConditions === null) return null;
  let defaultPlanning: z.infer<typeof safeDefaultPlanningSchema> | undefined;
  if (bundle.defaultPlanningSnapshot) {
    try {
      const planning = bundle.defaultPlanningSnapshot;
      if (!frozenModel || !bundle.inputSnapshot.realityProfileSnapshot || !bundle.symbolicLensSnapshot || !bundle.policyFingerprint
        || !bundle.defaultPlanningTraces || !bundle.worldSnapshots || bundle.defaultPlanningTraces.length !== bundle.worldSnapshots.length) return null;
      const expected = freezeDefaultPlanning({ version: planning.version, consentContext: planning.sourceBinding.consentContext,
        resources: planning.resources.map(item => ({ resourceKey: item.resourceKey, totalBudgetLimit: item.totalBudgetLimit, confirmedForSimulation: true })),
        fusion: { enabled: planning.fusion.enabled, confirmedForSimulation: planning.fusion.confirmedForSimulation },
        ...(planning.version === "formal-default-planner-v2" ? { relationshipResponse: planning.relationshipResponse.authorization } : {}) },
      { model: frozenModel, realityProfileSnapshot: bundle.inputSnapshot.realityProfileSnapshot, symbolicLens: bundle.symbolicLensSnapshot,
        horizonDays: bundle.inputSnapshot.horizonDays, acceptedAt: bundle.inputSnapshot.acceptedAt, consentContext: planning.sourceBinding.consentContext });
      if (!expected.ok || JSON.stringify(canonicalValue(expected.planning)) !== JSON.stringify(canonicalValue(planning))) return null;
      const policyInput = { ...bundle.inputSnapshot }; delete policyInput.planningHypothesis;
      delete policyInput.relationshipResponseHypothesis;
      if (createHash("sha256").update(runtimeCanonical(policyInput)).digest("hex").slice(0, 24) !== bundle.policyFingerprint) return null;
      const analysis = z.object({ trajectories: z.array(z.object({ trajectoryId: reference, trajectorySeed: z.number().int(), finalWorld: z.record(z.string(), z.unknown()) }).passthrough()).length(bundle.worldSnapshots.length) }).passthrough().parse(bundle.trajectoryAnalysis);
      // Persistence consumes these top-level events, not the World snapshots. Bind the
      // complete ledger, including branch ownership/order/time, to the accepted samples.
      const persistedEvents = analysis.trajectories.flatMap((trajectory, index) =>
        (bundle.worldSnapshots![index] as WorldStateV2).worldEvents.map((event, tickIndex) => ({
          ...event, branchId: trajectory.trajectoryId, tickIndex,
        })));
      if (JSON.stringify(canonicalValue(bundle.events)) !== JSON.stringify(canonicalValue(persistedEvents))) return null;
      defaultPlanning = projectDefaultPlanning(planning, bundle.defaultPlanningTraces.map((item, index) => {
        const trajectory = analysis.trajectories[index];
        if (item.trajectoryId !== trajectory.trajectoryId || JSON.stringify(canonicalValue(trajectory.finalWorld)) !== JSON.stringify(canonicalValue(bundle.worldSnapshots![index]))) throw new Error("invalid_planning_event_trace");
        if (item.trace.some(trace => trace.pathKey !== bundle.inputSnapshot.activePathKey || trace.worldBinding.worldNamespace !== `formal-${bundle.policyFingerprint}`
          || trace.worldBinding.simulationStartAt !== bundle.inputSnapshot.startedAt
          || !trace.proposalId.startsWith(`action_proposal_v2_formal_planning_formal_${bundle.policyFingerprint}_${trajectory.trajectorySeed}_`))) throw new Error("invalid_planning_event_trace");
        return { trace: item.trace, finalWorld: bundle.worldSnapshots![index] as WorldStateV2, pathKey: String(bundle.inputSnapshot.activePathKey), namespace: `formal_${bundle.policyFingerprint}_${trajectory.trajectorySeed}` };
      }));
    } catch { return null; }
  } else if (bundle.defaultPlanningTraces || bundle.policyFingerprint) return null;
  if (frozenModel && (!bundle.strategyPaths && bundle.inputSnapshot.activePathKey === "main")) return null;
  if (bundle.strategyPaths && (!frozenModel || bundle.inputSnapshot.activePathKey !== "main" || bundle.strategyPaths.paths.length !== frozenModel.rules.strategies.length)) return null;
  const strategyPaths: SafeResultProjection["strategyPaths"] = [];
  const allEventIds = new Set(bundle.events.map(event => event.id));
  for (const [index, path] of (bundle.strategyPaths?.paths ?? []).entries()) {
    const strategy = frozenModel!.rules.strategies[index];
    if (!strategy || strategy.participantKey !== path.key || strategy.label !== path.label || path.bundle.inputSnapshot.activePathKey !== path.key || JSON.stringify(canonicalValue(path.bundle.inputSnapshot.digitalLifeModel)) !== JSON.stringify(canonicalValue(frozenModel))) return null;
    if (JSON.stringify(canonicalValue(path.bundle.symbolicLensSnapshot)) !== JSON.stringify(canonicalValue(bundle.symbolicLensSnapshot))) return null;
    for (const key of ["ownerId", "seedContextId", "graphSnapshotId", "agentSnapshotId", "horizonDays", "startedAt", "acceptedAt", "graphLockedAt", "deterministicSeed", "realityProfileSnapshot", "agents", "edges"] as const) {
      if (JSON.stringify(canonicalValue(path.bundle.inputSnapshot[key])) !== JSON.stringify(canonicalValue(bundle.inputSnapshot[key]))) return null;
    }
    if (path.bundle.causalFingerprint === bundle.causalFingerprint || path.bundle.events.some(event => allEventIds.has(event.id))) return null;
    path.bundle.events.forEach(event => allEventIds.add(event.id));
    const projected = projectFormalSandboxResult(path.bundle);
    if (!projected) return null;
    const { strategyPaths: nestedPaths, ...projection } = projected;
    if (nestedPaths.length > 0) return null;
    strategyPaths.push({ key: ordinal("path", index), label: path.label, projection });
  }
  const profileSnapshot = bundle.inputSnapshot.realityProfileSnapshot;
  if (profileSnapshot) {
    if (bundle.inputSnapshot.ownerId !== profileSnapshot.ownerId || bundle.inputSnapshot.seedContextId !== profileSnapshot.seedContextId || profileSnapshot.revision !== profileSnapshot.profile.revision) return null;
    if (profileSnapshot.profileId === null && (profileSnapshot.revision !== 0 || listRealityProfileEntries(profileSnapshot.profile).some(({ field }) => field.classification !== "unknown"))) return null;
  }
  const realityProfile = profileSnapshot ? (() => {
    const entries = listRealityProfileEntries(profileSnapshot.profile).filter(({ key }) => !key.startsWith(LIFE_MODEL_DOMAIN_ENTRY_PREFIX));
    const worldInputs = profileSnapshot.profile.worldInputs;
    const worldVariables = projectWorldVariables(entries, bundle.worldSnapshots, environmentConditions ? new Set(environmentConditions.map(item => item.variableKey)) : undefined);
    if (!worldVariables) return null;
    const resourceLabelByKey = new Map(worldInputs.resources.map((resource) => [resource.key, resource.label]));
    return {
      status: "frozen" as const,
      revision: profileSnapshot.revision,
      facts: entries.filter(({ field }) => field.classification === "fact").map(({ label, field }, index) => ({ key: ordinal("fact", index), label, statement: field.value, evidenceSummary: field.evidenceSummary })),
      assumptions: entries.filter(({ field }) => field.classification === "assumption").map(({ label, field }, index) => ({ key: ordinal("assumption", index), label, statement: field.value, evidenceSummary: field.evidenceSummary })),
      unknowns: entries.filter(({ field }) => field.classification === "unknown").map(({ label }, index) => ({ key: ordinal("unknown", index), label })),
      structuredResources: worldInputs.resources.map((resource, index) => ({
        key: ordinal("resource", index),
        label: resource.label,
        resourceType: resource.resourceType,
        available: resource.available,
        unit: resource.unit,
        minimum: resource.minimum,
        maximum: resource.maximum,
        usePerTick: resource.usePerTick,
        classification: resource.classification,
        evidenceSummary: resource.evidenceSummary,
      })),
      structuredConstraints: worldInputs.constraints.map((constraint, index) => ({
        key: ordinal("constraint", index),
        label: constraint.label,
        resourceLabel: resourceLabelByKey.get(constraint.resourceKey)!,
        rule: constraint.rule,
        classification: constraint.classification,
        evidenceSummary: constraint.evidenceSummary,
      })),
      worldVariables,
    };
  })() : { status: "not_recorded" as const, revision: null, facts: [], assumptions: [], unknowns: [], structuredResources: [], structuredConstraints: [], worldVariables: [] };
  if (!realityProfile) return null;

  const agentIds = bundle.inputSnapshot.agents.map((item) => item.id);
  const edgeIds = bundle.inputSnapshot.edges.map((item) => item.id);
  const frozenEndpoints = bundle.inputSnapshot.edges.map((edge) => directed(edge.fromAgentId, edge.toAgentId));
  const agentIdSet = new Set(agentIds);
  if (!unique(agentIds) || !unique(edgeIds) || !unique(frozenEndpoints) || bundle.inputSnapshot.agents.some((agent) => !unique(agent.evidenceRefs)) || bundle.inputSnapshot.edges.some((edge) => !unique(edge.evidenceRefs) || !agentIdSet.has(edge.fromAgentId) || !agentIdSet.has(edge.toAgentId) || edge.fromAgentId === edge.toAgentId)) return null;

  const evidenceItems = bundle.sourceBoundary?.evidenceLedger?.items ?? [];
  const frozenSeedSummary = typeof bundle.inputSnapshot.seedSummary === "string" ? bundle.inputSnapshot.seedSummary.trim() : "";
  const visibleEvidenceItems = evidenceItems.filter((item) => {
    const claimKey = typeof item.claimKey === "string" ? item.claimKey : "";
    return !claimKey.startsWith("reality.profile.") && !claimKey.startsWith("formal.agent.")
      && (claimKey === "formal.seed.summary" || !frozenSeedSummary || item.statement !== frozenSeedSummary);
  });
  const visibleRunAssumptions = (bundle.sourceBoundary?.assumptionLedger?.assumptions ?? []).filter((item) => {
    const category = typeof item.category === "string" ? item.category : "";
    return !category.startsWith("reality_profile_") && !category.startsWith("digital_life_rule_");
  });
  const evidenceIds = evidenceItems.map((item) => item.id);
  if (!unique(evidenceIds)) return null;
  const evidenceIdSet = new Set(evidenceIds);

  const eventIds = bundle.events.map((event) => event.id);
  const claimIds = bundle.claims.map((claim) => claim.id);
  if (!unique(eventIds) || !unique(claimIds) || !unique(bundle.report.claimIds)) return null;
  const eventIdSet = new Set(eventIds);
  const claimIdSet = new Set(claimIds);
  if (bundle.report.claimIds.length !== claimIdSet.size || bundle.report.claimIds.some((id) => !claimIdSet.has(id)) || bundle.claims.some((claim) => !unique(claim.simulationEventIds) || !unique(claim.realEvidenceIds ?? []) || claim.simulationEventIds.some((id) => !eventIdSet.has(id)) || (claim.realEvidenceIds ?? []).some((id) => !evidenceIdSet.has(id)))) return null;

  const definitionDisplayById = new Map<string, string>();
  const entityDefinitionById = new Map<string, string | undefined>();
  const worldRelationEndpointsById = new Map<string, { fromEntityId: string; toEntityId: string; realEvidenceIds: string[]; provenanceSignature: string }>();
  const worldResourceShapeById = new Map<string, string>();
  const frozenWorldResources = profileSnapshot?.profile.worldInputs.resources ?? [];
  const frozenWorldConstraints = profileSnapshot?.profile.worldInputs.constraints ?? [];
  for (const snapshot of bundle.worldSnapshots ?? []) {
    const definitionIds = snapshot.agentDefinitions.map((item) => item.id);
    const entityIds = snapshot.entities.map((item) => item.id);
    const relations = snapshot.relations ?? [];
    const relationIds = relations.map((item) => item.id);
    const relationEndpoints = relations.map((item) => directed(item.fromEntityId, item.toEntityId));
    const resources = snapshot.resources ?? [];
    const resourceIds = resources.map((item) => item.id);
    const constraints = snapshot.constraints ?? [];
    const constraintIds = constraints.map((item) => item.id);
    if (!unique(definitionIds) || !unique(entityIds) || !unique(relationIds) || !unique(relationEndpoints) || !unique(resourceIds) || !unique(constraintIds)) return null;
    if (frozenWorldResources.length > 0) {
      if (resources.length !== frozenWorldResources.length || constraints.length !== frozenWorldConstraints.length) return null;
      for (let index = 0; index < frozenWorldResources.length; index += 1) {
        const frozen = frozenWorldResources[index]!;
        const modeled = resources[index]!;
        if (modeled.label !== frozen.label || modeled.resourceType !== frozen.resourceType || modeled.unit !== frozen.unit || modeled.min !== frozen.minimum || modeled.max !== frozen.maximum || modeled.available < modeled.min || modeled.available > modeled.max) return null;
        const signature = JSON.stringify([modeled.label, modeled.resourceType, modeled.unit, modeled.min, modeled.max]);
        const previous = worldResourceShapeById.get(modeled.id);
        if (previous && previous !== signature) return null;
        worldResourceShapeById.set(modeled.id, signature);
      }
      for (const frozen of frozenWorldConstraints) {
        const resourceIndex = frozenWorldResources.findIndex((resource) => resource.key === frozen.resourceKey);
        const modeledResource = resources[resourceIndex];
        const modeledConstraint = constraints.find((item) => item.target.id === modeledResource?.id && item.rule.value === frozen.rule.value);
        if (!modeledConstraint || modeledConstraint.rule.kind !== frozen.rule.kind) return null;
      }
    }
    const localDefinitionIds = new Set(definitionIds);
    const localEntityIds = new Set(entityIds);
    if (snapshot.entities.some((entity) => entity.agentDefinitionId !== undefined && !localDefinitionIds.has(entity.agentDefinitionId))) return null;
    if (relations.some((relation) => !localEntityIds.has(relation.fromEntityId) || !localEntityIds.has(relation.toEntityId) || relation.fromEntityId === relation.toEntityId)) return null;

    for (const definition of snapshot.agentDefinitions) {
      const previous = definitionDisplayById.get(definition.id);
      if (previous !== undefined && previous !== definition.displayName) return null;
      definitionDisplayById.set(definition.id, definition.displayName);
    }
    for (const entity of snapshot.entities) {
      if (entityDefinitionById.has(entity.id) && entityDefinitionById.get(entity.id) !== entity.agentDefinitionId) return null;
      entityDefinitionById.set(entity.id, entity.agentDefinitionId);
    }
    for (const relation of relations) {
      const realEvidenceIds = relation.provenance?.realEvidenceIds ?? [];
      if (!unique(realEvidenceIds) || realEvidenceIds.some((id) => !evidenceIdSet.has(id))) return null;
      const normalizedProvenance = provenanceSignature(relation.provenance);
      const previous = worldRelationEndpointsById.get(relation.id);
      if (previous && (previous.fromEntityId !== relation.fromEntityId || previous.toEntityId !== relation.toEntityId || previous.provenanceSignature !== normalizedProvenance)) return null;
      worldRelationEndpointsById.set(relation.id, { fromEntityId: relation.fromEntityId, toEntityId: relation.toEntityId, realEvidenceIds, provenanceSignature: normalizedProvenance });
    }
  }

  const definitionIdSet = new Set(definitionDisplayById.keys());
  const entityIdSet = new Set(entityDefinitionById.keys());
  const worldRelationIdSet = new Set(worldRelationEndpointsById.keys());
  if (bundle.events.some((event) => (event.actorId !== undefined && !definitionIdSet.has(event.actorId)) || !unique(event.targetEntityIds ?? []) || (event.targetEntityIds ?? []).some((id) => !entityIdSet.has(id)) || !unique(event.targetRelationIds ?? []) || (event.targetRelationIds ?? []).some((id) => !worldRelationIdSet.has(id)) || !unique(event.causalRealEvidenceIds ?? []) || (event.causalRealEvidenceIds ?? []).some((id) => !evidenceIdSet.has(id)) || !unique(event.priorWorldEventIds ?? []) || (event.priorWorldEventIds ?? []).some((id) => !eventIdSet.has(id)))) return null;

  const participantKeys = bundle.inputSnapshot.agents.map((_, index) => ordinal("person", index));
  const personKeyById = new Map(bundle.inputSnapshot.agents.map((agent, index) => [agent.id, participantKeys[index]!]));
  const corePersonKey = frozenModel?.agents.find(agent => agent.role === "user_core")?.key;
  const activePathKey = bundle.inputSnapshot.activePathKey;
  const effectivePersonKey = (key: string) => activePathKey && activePathKey !== "main" && key === corePersonKey ? activePathKey : key;
  const relationshipKeys = bundle.inputSnapshot.edges.map((_, index) => ordinal("relation", index));
  const peopleByDisplayName = new Map<string, string[]>();
  bundle.inputSnapshot.agents.forEach((agent) => peopleByDisplayName.set(agent.displayName, [...(peopleByDisplayName.get(agent.displayName) ?? []), personKeyById.get(agent.id)!]));

  const personKeyByDefinitionId = new Map<string, string>();
  if (frozenModel) {
    if (typeof bundle.causalFingerprint !== "string" || !/^[a-f0-9]{24}$/.test(bundle.causalFingerprint)) return null;
    const ids = createStableAgentWorldIdFactoryV2(`formal-${bundle.policyFingerprint ?? bundle.causalFingerprint}`);
    for (const agent of frozenModel.agents) {
      const definitionId = ids("agent_definition", agent.sourceAgentId);
      const displayName = definitionDisplayById.get(definitionId);
      if (displayName !== undefined && displayName !== agent.label) return null;
      if (displayName !== undefined) personKeyByDefinitionId.set(definitionId, agent.key);
    }
    if (personKeyByDefinitionId.size !== definitionDisplayById.size) return null;
  } else {
    for (const [definitionId, displayName] of definitionDisplayById) {
      const matches = peopleByDisplayName.get(displayName) ?? [];
      if (matches.length === 1) personKeyByDefinitionId.set(definitionId, matches[0]!);
    }
  }
  const personKeyByEntityId = new Map<string, string>();
  for (const [entityId, definitionId] of entityDefinitionById) {
    const personKey = definitionId === undefined ? undefined : personKeyByDefinitionId.get(definitionId);
    if (personKey) personKeyByEntityId.set(entityId, personKey);
  }

  const relationshipKeyByEndpoints = new Map(bundle.inputSnapshot.edges.map((edge, index) => [directed(effectivePersonKey(personKeyById.get(edge.fromAgentId)!), effectivePersonKey(personKeyById.get(edge.toAgentId)!)), relationshipKeys[index]!]));
  const relationshipKeysByUndirectedEndpoints = new Map<string, string[]>();
  bundle.inputSnapshot.edges.forEach((edge, index) => {
    const key = undirected(effectivePersonKey(personKeyById.get(edge.fromAgentId)!), effectivePersonKey(personKeyById.get(edge.toAgentId)!));
    relationshipKeysByUndirectedEndpoints.set(key, [...(relationshipKeysByUndirectedEndpoints.get(key) ?? []), relationshipKeys[index]!]);
  });
  const mappedWorldRelations = new Map<string, { fromPersonKey: string; toPersonKey: string; relationshipKey: string | undefined; realEvidenceIds: string[] }>();
  for (const [relationId, relation] of worldRelationEndpointsById) {
    const fromPersonKey = personKeyByEntityId.get(relation.fromEntityId);
    const toPersonKey = personKeyByEntityId.get(relation.toEntityId);
    if (!fromPersonKey || !toPersonKey) continue;
    const relationshipKey = relationshipKeyByEndpoints.get(directed(fromPersonKey, toPersonKey)) ?? relationshipKeyByEndpoints.get(directed(toPersonKey, fromPersonKey));
    mappedWorldRelations.set(relationId, { fromPersonKey, toPersonKey, relationshipKey, realEvidenceIds: relation.realEvidenceIds });
  }
  const activeRelationshipKeys = new Set([...mappedWorldRelations.values()].flatMap(relation => relation.relationshipKey ? [relation.relationshipKey] : []));
  const projectedSourceEdges = bundle.inputSnapshot.edges.flatMap((edge, index) =>
    !frozenModel || activeRelationshipKeys.has(relationshipKeys[index]!) ? [{ edge, key: relationshipKeys[index]! }] : [],
  );

  const relationshipEvidenceLinks = new Map<string, { relationshipKey: string; participantKeys: string[] }[]>();
  for (const relation of mappedWorldRelations.values()) {
    if (!relation.relationshipKey) continue;
    for (const evidenceId of relation.realEvidenceIds) relationshipEvidenceLinks.set(evidenceId, [...(relationshipEvidenceLinks.get(evidenceId) ?? []), { relationshipKey: relation.relationshipKey, participantKeys: [relation.fromPersonKey, relation.toPersonKey] }]);
  }

  const eventKeyById = new Map(bundle.events.map((event, index) => [event.id, ordinal("step", index)]));
  const eventLinks = new Map(bundle.events.map((event) => {
    const eventParticipantKeys = [...new Set([event.actorId ? personKeyByDefinitionId.get(event.actorId) : undefined, ...(event.targetEntityIds ?? []).map((id) => personKeyByEntityId.get(id))].filter((key): key is string => Boolean(key)))];
    const targetedRelations = (event.targetRelationIds ?? []).map((id) => mappedWorldRelations.get(id)?.relationshipKey).filter((key): key is string => Boolean(key));
    const eventParticipantSet = new Set(eventParticipantKeys);
    const inferredRelations = (event.targetRelationIds?.length ?? 0) > 0 ? [] : projectedSourceEdges.flatMap(({ edge, key }) => {
      const from = effectivePersonKey(personKeyById.get(edge.fromAgentId)!);
      const to = effectivePersonKey(personKeyById.get(edge.toAgentId)!);
      const candidates = relationshipKeysByUndirectedEndpoints.get(undirected(from, to)) ?? [];
      return eventParticipantSet.has(from) && eventParticipantSet.has(to) && candidates.length === 1 ? [key] : [];
    });
    return [event.id, { participantKeys: eventParticipantKeys, relationshipKeys: [...new Set([...targetedRelations, ...inferredRelations])] }] as const;
  }));

  const resourceChanges = (bundle.worldSnapshots ?? []).flatMap((snapshot, pathIndex) =>
    frozenWorldResources.flatMap((frozen, resourceIndex) => {
      const resource = snapshot.resources?.[resourceIndex];
      if (!resource) return [];
      return [{
        key: ordinal("change", pathIndex * frozenWorldResources.length + resourceIndex),
        pathKey: ordinal("path", pathIndex),
        label: frozen.label,
        before: frozen.available,
        after: resource.available,
        unit: frozen.unit,
        minimum: frozen.minimum,
        maximum: frozen.maximum,
        boundary: "simulation_change" as const,
      }];
    }),
  );
  const relationshipChanges: z.infer<typeof relationshipChangeSchema>[] = [];
  for (const event of bundle.events) {
    for (const delta of event.deltas ?? []) {
      if (delta.valueType !== "relation") continue;
      const relation = (event.targetRelationIds ?? []).find(id => delta.path === `relations.${id}.signal`);
      const relationshipKey = relation ? mappedWorldRelations.get(relation)?.relationshipKey : undefined;
      const changed = relationshipChangeSchema.safeParse({ key: ordinal("relation-change", relationshipChanges.length), stepKey: eventKeyById.get(event.id), relationshipKey, before: delta.before, after: delta.after, boundary: "simulation_change" });
      if (!changed.success) return null;
      relationshipChanges.push(changed.data);
    }
  }
  const projection = {
    symbolicLens,
    ...(defaultPlanning ? { defaultPlanning } : {}),
    ...(environmentConditions ? { environmentConditions } : {}),
    ...(guardObservations ? { guardObservations } : {}),
    digitalLifeModel,
    strategyPaths,
    relationshipChanges,
    participants: bundle.inputSnapshot.agents.map((agent, index) => ({ key: participantKeys[index]!, label: agent.displayName, role: agent.actorType === "self" ? "scenario decision maker" as const : "frozen participant" as const })),
    relationships: projectedSourceEdges.map(({ edge, key }) => ({ key, fromPersonKey: effectivePersonKey(personKeyById.get(edge.fromAgentId)!), toPersonKey: effectivePersonKey(personKeyById.get(edge.toAgentId)!), label: edge.relationshipType })),
    facts: visibleEvidenceItems.map((fact, index) => ({
      key: ordinal("fact", index),
      statement: fact.claimKey === "formal.seed.summary" ? "本次运行使用已提交的 Seed 作为 Reality evidence；情境原文未展示。" : fact.statement,
      boundary: "user_provided_fact" as const,
    })),
    assumptions: visibleRunAssumptions.map((assumption, index) => ({ key: ordinal("assumption", index), statement: assumption.statement, boundary: "system_assumption" as const })),
    realityProfile,
    resourceChanges,
    steps: bundle.events.map((event, index) => ({ key: eventKeyById.get(event.id)!, order: index + 1, label: event.eventType.replaceAll("_", " "), kind: "sandbox_simulation" as const, boundary: "simulation_step" as const, participantKeys: eventLinks.get(event.id)!.participantKeys, relationshipKeys: eventLinks.get(event.id)!.relationshipKeys })),
    claims: bundle.claims.map((claim, index) => {
      const stepKeys = claim.simulationEventIds.map((id) => eventKeyById.get(id)!);
      const links = claim.simulationEventIds.map((id) => eventLinks.get(id)!);
      const evidenceLinks = (claim.realEvidenceIds ?? []).flatMap((id) => relationshipEvidenceLinks.get(id) ?? []);
      return { key: ordinal("claim", index), statement: claim.statement, uncertainty: claim.uncertaintyStatement, boundary: "conditional_claim" as const, stepKeys, supportingStepKeys: stepKeys, participantKeys: [...new Set([...links.flatMap((item) => item.participantKeys), ...evidenceLinks.flatMap((item) => item.participantKeys)])], relationshipKeys: [...new Set([...links.flatMap((item) => item.relationshipKeys), ...evidenceLinks.map((item) => item.relationshipKey)])] };
    }),
  };
  if (Object.hasOwn(bundle, "trajectoryAnalysis")) {
    if (!validateRecordedTimelineAnalysis(bundle)) return null;
    if (frozenModel) {
      const timeline = projectFormalSandboxTimeline(bundle, {
        eventKeys: eventKeyById, eventLinks,
        claimKeys: new Map(bundle.events.map(event => [event.id, bundle.claims.flatMap((claim, index) => claim.simulationEventIds.includes(event.id) ? [ordinal("claim", index)] : [])])),
        factKeys: new Map(visibleEvidenceItems.map((item, index) => [item.id, ordinal("fact", index)])),
        assumptionKeys: new Map(visibleRunAssumptions.flatMap((item, index) => typeof item.id === "string" ? [[item.id, ordinal("assumption", index)] as const] : [])),
        relationLabels: new Map([...mappedWorldRelations.entries()].flatMap(([id, relation]) => {
          const label = projection.relationships.find(item => item.key === relation.relationshipKey)?.label;
          return label ? [[id, label] as const] : [];
        })),
      });
      if (!timeline) return null;
      return finish({ ...projection, timeline });
    }
  }
  return finish(projection);

  function finish(candidate: typeof projection & { timeline?: z.infer<typeof safeSimulationTimelineSchema> }): SafeResultProjection | null {
    try {
      const sourceId = usedCorrectionSourceRunId(bundle);
      if (sourceId && options.correctionSources?.has(sourceId) && !projectFormalSandboxResult(options.correctionSources.get(sourceId))) return null;
      const usedCorrections = projectUsedCorrections(bundle, candidate.timeline, options);
      if (usedCorrections === null) return null;
      return safeResultProjectionSchema.safeParse({ ...candidate, ...(usedCorrections ? { usedCorrections } : {}) }).data ?? null;
    } catch { return null; }
  }
}
