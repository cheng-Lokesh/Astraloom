import { NextResponse } from "next/server";
import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  selector: z.object({ seed_id: z.string().uuid() }).strict(),
  idempotency_key: z.string().uuid(),
  include_parallel_selves: z.boolean().optional().default(true),
  path_labels: z.array(z.string().trim().min(1).max(100)).max(2).optional(),
}).strict();

const safetyLevelSchema = z.enum(["safe", "caution", "downgraded"]);
const snapshotVersionSchema = z.literal("phase3-agent-snapshot-v1");
const opaqueEvidenceRefSchema = z.union([
  z.literal("seed:submitted"),
  z.literal("key_person:confirmed"),
  z.literal("user_supplement"),
  z.string().regex(/^seed_context:[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}:[0-9a-f]{16,64}$/),
]);
const safeSnapshotSchema = z.object({
  id: z.string().uuid(),
  version: snapshotVersionSchema,
  safety_level: safetyLevelSchema,
  error_code: z.union([z.literal("safety_downgraded"), z.null()]),
}).strip().superRefine((snapshot, context) => {
  const expectedErrorCode = snapshot.safety_level === "downgraded" ? "safety_downgraded" : null;
  if (snapshot.error_code !== expectedErrorCode) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["error_code"], message: "invalid safety result" });
  }
});
const safeAgentSchema = z.object({
  id: z.string().uuid(),
  snapshot_id: z.string().uuid(),
  key_person_id: z.string().uuid().nullable(),
  version: snapshotVersionSchema,
  agent_type: z.enum(["user_core", "user_variant", "npc"]),
  display_name: z.string().trim().min(1).max(160),
  relationship_to_user: z.string().trim().min(1).max(160),
  source: z.enum(["conservative_snapshot", "confirmed_person_snapshot"]),
  confidence: z.number().int().min(0).max(100),
  evidence_refs: z.array(opaqueEvidenceRefSchema).min(1).max(32),
  safety_level: safetyLevelSchema,
}).strip();

function parseSafeAgents(snapshot: z.infer<typeof safeSnapshotSchema>, value: unknown) {
  const agents = z.array(safeAgentSchema).safeParse(value);
  if (!agents.success) return null;
  if (agents.data.length === 0) return null;
  if (agents.data.some((agent) => agent.snapshot_id !== snapshot.id || agent.safety_level !== snapshot.safety_level)) {
    return null;
  }
  if (agents.data.some((agent) => (
    (agent.agent_type === "npc" && agent.key_person_id === null)
    || (agent.agent_type !== "npc" && agent.key_person_id !== null)
  ))) return null;
  const userCores = agents.data.filter((agent) => agent.agent_type === "user_core");
  if (userCores.length !== 1) return null;
  if (agents.data.filter((agent) => agent.agent_type === "user_variant").length > 2) return null;
  const npcKeyPersonIds = agents.data
    .filter((agent) => agent.agent_type === "npc")
    .map((agent) => agent.key_person_id);
  if (new Set(npcKeyPersonIds).size !== npcKeyPersonIds.length) return null;
  if (snapshot.safety_level === "downgraded"
    && (agents.data.length !== 1 || agents.data[0]?.agent_type !== "user_core")) return null;
  return agents.data;
}

function isJsonMediaType(contentType: string | null) {
  return contentType?.split(";", 1)[0]?.trim().toLowerCase() === "application/json";
}

function traceId() { return `agent_snapshot_${crypto.randomUUID()}`; }
function failure(status: number, errorCode: string, trace: string) {
  return NextResponse.json({ ok: false, error_code: errorCode, trace_id: trace }, { status });
}
function errorStatus(message: string) {
  if (message === "seed_not_found") return [404, message] as const;
  if (message === "unauthenticated") return [401, message] as const;
  if (message === "agent_snapshot_invalid") return [400, message] as const;
  if (message === "idempotency_key_content_conflict" || message === "safety_blocked") return [409, message] as const;
  return [500, "persistence_failed"] as const;
}

export async function POST(request: Request) {
  const trace = traceId();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return failure(500, "persistence_failed", trace);
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user?.id) return failure(401, "unauthenticated", trace);
  if (!isJsonMediaType(request.headers.get("content-type"))) {
    return failure(400, "invalid_request", trace);
  }
  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return failure(400, "invalid_request", trace);

  const { data, error } = await supabase.rpc(parsed.data.path_labels ? "generate_scene_agents" : "generate_agent_snapshot_phase3", {
    ...(parsed.data.path_labels ? {p_path_labels:parsed.data.path_labels} : {}),
    p_seed_context_id: parsed.data.selector.seed_id,
    p_idempotency_key: parsed.data.idempotency_key,
    p_include_parallel_selves: parsed.data.include_parallel_selves,
  });
  if (error) {
    const [status, code] = errorStatus(error.message);
    return failure(status, code, trace);
  }
  if (!Array.isArray(data) || data.length !== 1 || !data[0] || typeof data[0] !== "object") {
    return failure(500, "persistence_failed", trace);
  }
  const row = data[0] as { idempotent?: unknown; snapshot?: unknown; agents?: unknown };
  const snapshot = safeSnapshotSchema.safeParse(row.snapshot);
  const agents = snapshot.success ? parseSafeAgents(snapshot.data, row.agents) : null;
  if (typeof row.idempotent !== "boolean" || !snapshot.success || !agents) {
    return failure(500, "persistence_failed", trace);
  }
  return NextResponse.json({
    ok: true, error_code: null, trace_id: trace, source: "controlled_snapshot", idempotent: row.idempotent,
    snapshot: snapshot.data, agents,
  }, { status: row.idempotent ? 200 : 201 });
}
