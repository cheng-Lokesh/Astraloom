import { NextResponse } from "next/server";
import { z } from "zod";

import { evidenceCreate, evidenceRevision, evidenceRow } from "@/lib/decision-workspace/evidence-contract";
import { sandboxFailure, sandboxTrace } from "@/lib/formal-sandbox/http.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const columns = "id,title,content,status,revision";
const pageSize = 100;
const headers = { "Cache-Control": "no-store" };

function acceptsJson(request: Request) {
  return request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() === "application/json";
}

async function owner(trace: string) {
  const client = await createSupabaseServerClient();
  if (!client) return { ok: false, response: sandboxFailure(503, "persistence_unavailable", trace) } as const;
  const { data, error } = await client.auth.getUser();
  if (error || !data.user?.id || data.user.is_anonymous) {
    return { ok: false, response: sandboxFailure(401, "unauthenticated", trace) } as const;
  }
  return { ok: true, client, ownerId: data.user.id } as const;
}

async function ledgerOwner(trace: string, runId: string) {
  const context = await owner(trace);
  if (!context.ok) return context;
  const { data, error } = await context.client.from("simulations")
    .select("id").eq("id", runId).eq("user_id", context.ownerId)
    .eq("execution_version", "formal-account-sandbox-m1-v1").eq("status", "completed").maybeSingle();
  if (error) return { ok: false, response: sandboxFailure(503, "persistence_unavailable", trace) } as const;
  if (!data) return { ok: false, response: sandboxFailure(404, "run_not_found", trace) } as const;
  return context;
}

export async function GET(request: Request) {
  const trace = sandboxTrace("workspace_evidence");
  try {
    const params = new URL(request.url).searchParams;
    const runId = z.string().uuid().safeParse(params.get("run_id"));
    if (!runId.success || params.size !== 1) return sandboxFailure(422, "invalid_request", trace);
    const context = await ledgerOwner(trace, runId.data);
    if (!context.ok) return context.response;
    const { data, error } = await context.client.from("workspace_evidence")
      .select(columns).eq("run_id", runId.data).eq("user_id", context.ownerId)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(pageSize + 1);
    const rows = z.array(evidenceRow).safeParse(data);
    if (error || !rows.success) return sandboxFailure(503, "persistence_unavailable", trace);
    return NextResponse.json({ ok: true, items: rows.data.slice(0, pageSize), hasMore: rows.data.length > pageSize }, { headers });
  } catch {
    return sandboxFailure(500, "persistence_failed", trace);
  }
}

export async function POST(request: Request) {
  const trace = sandboxTrace("workspace_evidence_create");
  if (!acceptsJson(request)) return sandboxFailure(422, "invalid_request", trace);
  try {
    const parsed = evidenceCreate.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return sandboxFailure(422, "invalid_request", trace);
    const { runId, id, title, content } = parsed.data;
    const context = await ledgerOwner(trace, runId);
    if (!context.ok) return context.response;
    const { data, error } = await context.client.from("workspace_evidence")
      .upsert({ id, user_id: context.ownerId, run_id: runId, title, content }, { onConflict: "user_id,id", ignoreDuplicates: true })
      .select(columns).maybeSingle();
    if (error) return sandboxFailure(503, "persistence_unavailable", trace);
    if (!data) {
      const existing = await context.client.from("workspace_evidence").select(columns)
        .eq("user_id", context.ownerId).eq("run_id", runId).eq("id", id).maybeSingle();
      if (existing.error) return sandboxFailure(503, "persistence_unavailable", trace);
      const prior = evidenceRow.safeParse(existing.data);
      if (!prior.success || prior.data.title !== title || prior.data.content !== content) {
        return sandboxFailure(409, "idempotency_key_content_conflict", trace);
      }
      return NextResponse.json({ ok: true, evidence: prior.data }, { headers });
    }
    const record = evidenceRow.safeParse(data);
    if (!record.success) return sandboxFailure(503, "persistence_unavailable", trace);
    return NextResponse.json({ ok: true, evidence: record.data }, { status: 201, headers });
  } catch {
    return sandboxFailure(500, "persistence_failed", trace);
  }
}

export async function PATCH(request: Request) {
  const trace = sandboxTrace("workspace_evidence_revise");
  if (!acceptsJson(request)) return sandboxFailure(422, "invalid_request", trace);
  try {
    const parsed = evidenceRevision.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return sandboxFailure(422, "invalid_request", trace);
    const { runId, id, status, expectedRevision } = parsed.data;
    const context = await ledgerOwner(trace, runId);
    if (!context.ok) return context.response;
    const { data, error } = await context.client.from("workspace_evidence")
      .update({ status, revision: expectedRevision + 1 })
      .eq("id", id).eq("run_id", runId).eq("user_id", context.ownerId).eq("revision", expectedRevision)
      .select(columns).maybeSingle();
    if (error) return sandboxFailure(503, "persistence_unavailable", trace);
    if (!data) return sandboxFailure(409, "evidence_revision_conflict", trace);
    const record = evidenceRow.safeParse(data);
    if (!record.success) return sandboxFailure(503, "persistence_unavailable", trace);
    return NextResponse.json({ ok: true, evidence: record.data }, { headers });
  } catch {
    return sandboxFailure(500, "persistence_failed", trace);
  }
}
