import { NextResponse } from "next/server";
import { readOwnedResult } from "@/lib/formal-sandbox/owned-result.server";
import { issueShareToken, projectShareSummary, shareHorizon, shareRequest } from "@/lib/product-workspace/share-summary";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServiceRoleSupabaseClient } from "@/lib/supabase/service-role.server";

const headers = { "cache-control": "private, no-store" };
const version = "formal-account-sandbox-m1-v1";

export async function POST(request: Request) {
  const fail = (status: number, error_code: string) => NextResponse.json({ ok: false, error_code }, { status, headers });
  if (request.headers.get("content-type")?.split(";")[0]?.toLowerCase() !== "application/json") {
    return fail(422, "invalid_request");
  }
  const parsed = shareRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(422, "invalid_request");
  try {
    const client = await createSupabaseServerClient();
    if (!client || !getServiceRoleSupabaseClient()) return fail(503, "share_unavailable");
    const auth = await client.auth.getUser();
    const user = auth.data.user;
    if (auth.error || !user || user.is_anonymous) return fail(401, "unauthenticated");
    const { runId, ttl } = parsed.data;
    const { data: row, error } = await client.from("simulations").select("status,time_horizon,safety_level")
      .eq("user_id", user.id).eq("id", runId).eq("execution_version", version).maybeSingle();
    if (error) return fail(503, "share_unavailable");
    if (!row || row.status !== "completed") return fail(404, "run_unavailable");
    if (!["normal", "safe", "caution"].includes(row.safety_level)) return fail(403, "share_unavailable");
    const horizon = shareHorizon.safeParse(row.time_horizon);
    if (!horizon.success) return fail(422, "unsupported_horizon");
    const result = await readOwnedResult(client, user.id, runId);
    if (!result.ok) return fail(result.status, result.code);
    const { token, hash } = issueShareToken();
    const { data: snapshot, error: insertError } = await client.from("workspace_shared_snapshots").insert({
      token_hash: hash, user_id: user.id, run_id: runId, ttl_hours: ttl === "24h" ? 24 : 168,
      ...projectShareSummary(result.projection, horizon.data),
    }).select("expires_at").single();
    if (insertError || !snapshot?.expires_at) return fail(503, "share_unavailable");

    return NextResponse.json({
      ok: true, sharePath: `/app/preview/fork?share=${encodeURIComponent(token)}`, expiresAt: snapshot.expires_at,
    }, { status: 201, headers });
  } catch {
    return fail(503, "share_unavailable");
  }
}
