import type { TrajectoryResultV2 } from "@/lib/v2/trajectory/types";
import { z } from "zod";
import { digitalLifeModelSchema, listDigitalLifeEnvironmentVariables } from "@/lib/digital-life/model";
import { parseFrozenDefaultPlanning } from "@/lib/formal-planning";
import { currentSymbolicPeriod } from "@/lib/formal-symbolic-lens/frame";
import { realityProfileDraftSchema } from "@/lib/reality-profile/profile";
import { buildFormalWhatIfPairV1 } from "@/lib/formal-sandbox/runtime";
import { summarySchema, whatIfRequest } from "./contracts";

const frozen = z.object({
  inputSnapshot: z.object({
    ownerId: z.string().uuid(), seedContextId: z.string().uuid(), graphSnapshotId: z.string().uuid(),
    agentSnapshotId: z.string().uuid(), activePathKey: z.literal("main"),
    realityProfileSnapshot: z.object({ profile: realityProfileDraftSchema }).passthrough(),
    digitalLifeModel: digitalLifeModelSchema,
    horizonDays: z.union([z.literal(30),z.literal(90)]), deterministicSeed: z.number().int(),
    graphLockedAt: z.string().optional(), seedSummary: z.string(), agents: z.array(z.unknown()), edges: z.array(z.unknown()),
    calibrationSnapshot: z.record(z.string(),z.unknown()), safetyLevel: z.enum(["safe","caution"]),
    outcomeCalibration: z.unknown().optional(), defaultPlanningAuthorization: z.unknown().optional(),
  }), defaultPlanningSnapshot: z.unknown().optional(),
});

export function readWhatIfSource(bundle: unknown, owner: string) {
  const parsed = frozen.safeParse(bundle);
  if (!parsed.success || parsed.data.inputSnapshot.ownerId !== owner) return null;
  const { inputSnapshot, defaultPlanningSnapshot } = parsed.data;
  const { digitalLifeModel, activePathKey, defaultPlanningAuthorization, ...input } = inputSnapshot;
  if (activePathKey !== "main" || Boolean(defaultPlanningAuthorization) !== Boolean(defaultPlanningSnapshot)) return null;
  const planning = defaultPlanningSnapshot ? parseFrozenDefaultPlanning(defaultPlanningSnapshot) : undefined;
  const binding = planning?.sourceBinding;
  if (binding && (binding.ownerId !== owner || binding.seedContextId !== input.seedContextId || binding.graphSnapshotId !== input.graphSnapshotId ||
    binding.agentSnapshotId !== input.agentSnapshotId || binding.profileRevision !== digitalLifeModel.profileRevision)) return null;
  const options = listDigitalLifeEnvironmentVariables(input.realityProfileSnapshot.profile).map(({key,label,value}) => ({key,label,value}));
  return { input: { ...input, digitalLifeRules: digitalLifeModel.rules }, planning, options };
}

function describeStep(trajectory: TrajectoryResultV2, tick: number) {
  const world = trajectory.finalWorld;
  const event = world.worldEvents.find(item => item.id === trajectory.steps[tick]?.worldEventId);
  if (!event) return "没有后续行动";
  const operation = event.operation;
  switch (operation.actionType) {
    case "allocate_resource": {
      const resource = world.resources.find(item => item.id === operation.resourceId);
      return (resource?.label ?? "资源") + "投入 " + operation.amount + (resource?.unit ?? "");
    }
    case "request_information": return "询问「" + operation.question + "」";
    case "update_commitment": return "将「" + operation.label + "」标为" + ({planned:"计划中",active:"进行中",fulfilled:"已履行",cancelled:"已取消"})[operation.status];
    case "update_relation_signal": return "关系回应变为" + ({positive:"积极",neutral:"中性",negative:"消极"})[operation.signal];
    case "update_external_variable": return "将外部条件改为「" + operation.value + "」";
    case "record_observation": return "记录「" + operation.observation + "」";
  }
}

export async function runWhatIf(source: NonNullable<ReturnType<typeof readWhatIfSource>>, request: z.infer<typeof whatIfRequest>) {
  const option = source.options.find(item => item.key === request.change.variableKey);
  if (!option || option.value === request.change.value) return { ok: false as const, errorCode: "invalid_experiment_change" };
  const now = Date.now(), acceptedAt = new Date(now).toISOString();
  const result = await buildFormalWhatIfPairV1({ version: "formal-what-if-execution-v1", experimentId: request.requestId,
    frozenInput: { ...source.input, acceptedAt, startedAt: new Date(now + 300_000).toISOString(),
      symbolicLens: {version:"formal-symbolic-run-v1", classification:"symbolic_lens", causalUse:false,
        status:"not_authorized", frozenAt:acceptedAt, assessedPeriod:currentSymbolicPeriod(acceptedAt),
        preferenceRevision:0, frame:null, provenance:null} },
    change: request.change }, { planning: source.planning });
  if (!result.ok) return result;
  const { baseline, variant, downstreamComparison } = result.pair;
  const count = (steps: { worldEventId?: string | null }[]) => steps.filter(step => step.worldEventId).length;
  return { ok: true as const, summary: summarySchema.parse({
    label: option.label, original: option.value, alternative: request.change.value,
    samples: downstreamComparison.samples.map((sample, index) => ({
      baselineEvents: count(baseline.trajectoryAnalysis.trajectories[index].steps),
      variantEvents: count(variant.trajectoryAnalysis.trajectories[index].steps), divergence: sample.firstDivergence && { ...sample.firstDivergence,
        originalStep: describeStep(baseline.trajectoryAnalysis.trajectories[index], sample.firstDivergence.tickIndex),
        alternativeStep: describeStep(variant.trajectoryAnalysis.trajectories[index], sample.firstDivergence.tickIndex),
      },
    })),
  }) };
}
