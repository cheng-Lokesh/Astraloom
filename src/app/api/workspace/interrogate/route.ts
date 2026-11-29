import { NextResponse } from "next/server";
import { z } from "zod";

import { answerFromRunEvidence } from "@/lib/decision-workspace/agent-evidence";
import { readOwnedResult } from "@/lib/formal-sandbox/owned-result.server";
import { sandboxFailure, sandboxTrace } from "@/lib/formal-sandbox/http.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const input = z.object({
  runId: z.string().uuid(),
  pathKey: z.string().regex(/^main$|^path-[1-9]\d*$/).default("main"),
  agentId: z.string().regex(/^person-[1-9]\d*$/),
  message: z.string().trim().min(2).max(400),
  tone: z.enum(["温和试探", "直接亮底牌", "情感共鸣"]),
}).strict();

export async function POST(request: Request) {
  const trace = sandboxTrace("agent_evidence");
  if (request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() !== "application/json") {
    return sandboxFailure(422, "invalid_request", trace);
  }
  try {
    const parsed = input.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return sandboxFailure(422, "invalid_request", trace);
    const client = await createSupabaseServerClient();
    if (!client) return sandboxFailure(503, "persistence_failed", trace);
    const { data, error } = await client.auth.getUser();
    if (error || !data.user?.id || data.user.is_anonymous) return sandboxFailure(401, "unauthenticated", trace);

    const result = await readOwnedResult(client, data.user.id, parsed.data.runId);
    if (!result.ok) return sandboxFailure(result.status, result.code, trace);
    const path = parsed.data.pathKey === "main" ? result.projection
      : result.projection.strategyPaths?.find(item => item.key === parsed.data.pathKey)?.projection;
    const answer = path ? answerFromRunEvidence(path, parsed.data) : null;
    if (!answer) return sandboxFailure(404, "person_not_found", trace);
    return NextResponse.json({ ok: true, mode: "simulation", ...answer }, {
      headers: { "cache-control": "no-store" },
    });
  } catch {
    return sandboxFailure(500, "persistence_failed", trace);
  }
}
