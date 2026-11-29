import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServiceRoleSupabaseClient } from "@/lib/supabase/service-role.server";
import { freezeAccountBasis } from "@/lib/reality-intake/account-basis.server";
import { derivePlanningHypothesis } from "@/lib/formal-planning";
import { parseFrozenSymbolicLens } from "@/lib/formal-sandbox/symbolic-lens";
import { verifySafety } from "@/lib/safety/safety-verifier";
import type { SeedContextDraft } from "@/types/seed-context";
import { contextualInteractions } from "./developments.server";
import {
  reportedSpeakers,
  simulateWithDevelopments,
  simulateNature,
  type NaturalResult,
} from "./engine";

const launchSchema = z
  .object({
    reality: z
      .string()
      .trim()
      .min(1)
      .max(3000)
      .regex(/[\p{L}\p{N}]/u),
    question: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .regex(/[\p{L}\p{N}]/u),
    horizon: z.union([z.literal(30), z.literal(90)]),
    requestId: z.string().uuid(),
    consent: z.literal(true),
    allowProvider: z.boolean().default(false),
  })
  .strict();

export type NaturalSnapshot = NaturalResult & {
  reality: string;
  seed: string;
  participants: string[];
  activities: string[];
  timing: {
    status: string;
    reduction: number;
    snapshotId?: string;
    cautiousExpansion?: boolean;
  };
  aiUsed: boolean;
  generatedDevelopments: number;
};

export async function launchNaturalRun(request: Request) {
  const trace = crypto.randomUUID();
  const reply = (status: number, data: object) =>
    Response.json(
      { ...data, trace_id: trace },
      { status, headers: { "cache-control": "private, no-store" } },
    );
  const client = await createSupabaseServerClient();
  const auth = await client?.auth.getUser();
  const user = auth?.data.user;
  if (!client || !user || user.is_anonymous)
    return reply(401, {
      error_code: "sign_in_required",
      error: "请登录后开始推演。",
    });
  const parsed = launchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return reply(422, {
      error_code: "invalid_input",
      error: "请填写现实处境、想看的未来，并确认保存。",
    });
  const { question, reality, horizon, requestId, allowProvider } = parsed.data;
  const now = new Date().toISOString();
  const draft: SeedContextDraft = {
    id: requestId,
    questionText: question,
    situationSummary: reality,
    trackType: "crossroad",
    timeWindow: horizon === 30 ? "30_days" : "90_days",
    keyPeopleText: "",
    privacyAck: true,
    privacySafetyAck: true,
    status: "submitted",
    locale: "zh",
    createdAt: now,
    updatedAt: now,
  };
  const safety = verifySafety({ seedContext: draft });
  if (["blocked", "downgraded"].includes(safety.safetyLevel))
    return reply(422, {
      error_code: "safety_boundary",
      error: safety.userMessage || "该处境需要专业判断，暂时无法推演。",
    });
  const storage = getServiceRoleSupabaseClient();
  if (!storage)
    return reply(503, {
      error_code: "storage_unavailable",
      error: "当前无法保存推演。",
    });
  const submission = await client.rpc("submit_seed_context_phase2", {
    p_submission_key: requestId,
    p_payload: {
      questionText: question,
      situationSummary: reality,
      trackType: "crossroad",
      timeWindow: draft.timeWindow,
      keyPeopleText: "",
      recentEvents: "",
      decisionOptions: "",
      worries: "",
      forbiddenActions: "",
      safetyBoundaries: "",
      desiredOutput: question,
      privacyAck: true,
      privacySafetyAck: true,
      accountBasis: { allowProvider },
    },
  });
  if (submission.error?.message === "idempotency_key_content_conflict")
    return reply(409, {
      error_code: "request_conflict",
      error: "这次提交的内容发生了变化，请重新发起。",
    });
  const id = z.string().uuid().safeParse(submission.data?.[0]?.seed_context_id);
  if (submission.error || !id.success) throw new Error("seed_unavailable");
  const read = () =>
    client
      .from("natural_simulation_runs")
      .select("id")
      .eq("user_id", user.id)
      .eq("id", id.data)
      .maybeSingle();
  const existing = await read();
  if (existing.error) throw new Error("run_unavailable");
  if (existing.data) return reply(200, { id: id.data });
  const [seedRow, lensRow, basis] = await Promise.all([
    client
      .from("seed_contexts")
      .select("participant_hints")
      .eq("user_id", user.id)
      .eq("id", id.data)
      .single(),
    client.rpc("freeze_symbolic_run_lens_v1", {
      p_owner_id: user.id,
      p_at: now,
    }),
    freezeAccountBasis(id.data, user.id, draft, allowProvider),
  ]);
  if (seedRow.error || lensRow.error) throw new Error("context_unavailable");
  const lens = parseFrozenSymbolicLens(lensRow.data, user.id, now);
  const frame =
    "frame" in lens && lens.status === "attached" ? lens.frame : null;
  const hypothesis = frame ? derivePlanningHypothesis(frame.calculation) : null;
  const reduction = hypothesis?.reduction ?? 0;
  const cautiousExpansion = Boolean(hypothesis?.derivation.cautionReduction);
  const participants = [
    ...new Set<string>([
      ...reportedSpeakers(reality),
      ...(seedRow.data.participant_hints ?? []),
      ...basis.items.flatMap((i) => (i.participant ? [i.participant] : [])),
    ]),
  ].filter((p) => reality.includes(p));
  const activities = (basis.proposedActions ?? []).filter((a) =>
    reality.includes(a),
  );
  const seed = randomBytes(16).toString("hex");
  const input = {
    question,
    reality,
    horizon,
    participants,
    activities,
    paceReduction: reduction,
    cautiousExpansion,
  };
  const resolve = allowProvider ? contextualInteractions(draft) : null;
  const { run, accepted } = resolve
    ? await simulateWithDevelopments(input, seed, resolve)
    : { run: simulateNature(input, seed), accepted: 0 };
  const snapshot: NaturalSnapshot = {
    ...run,
    generatedDevelopments: accepted,
    reality,
    seed,
    participants,
    activities,
    aiUsed: basis.aiUsed,
    timing: {
      status: "status" in lens ? lens.status : "not_authorized",
      reduction,
      cautiousExpansion,
      ...("provenance" in lens && lens.provenance
        ? { snapshotId: lens.provenance.snapshotId }
        : {}),
    },
  };
  const saved = await storage
    .from("natural_simulation_runs")
    .insert({ id: id.data, user_id: user.id, question, snapshot });
  if (saved.error && !(saved.error.code === "23505" && (await read()).data))
    throw new Error("write_failed");
  return reply(saved.error ? 200 : 201, { id: id.data });
}
