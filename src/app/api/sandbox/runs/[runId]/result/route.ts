import { accountBasisSchema } from "@/lib/reality-intake/account-basis";
import { NextResponse } from "next/server";
import { z } from "zod";

import { sandboxFailure, sandboxTrace } from "@/lib/formal-sandbox/http.server";
import { readOwnedResult } from "@/lib/formal-sandbox/owned-result.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: { params: Promise<{ runId: string }> }) {
  const trace = sandboxTrace("result");
  try {
    const { runId } = await params;
    if (!z.string().uuid().safeParse(runId).success) return sandboxFailure(422, "invalid_request", trace);
    const client = await createSupabaseServerClient();
    if (!client) return sandboxFailure(500, "persistence_failed", trace);

    const { data: auth, error: authError } = await client.auth.getUser();
    if (authError || !auth.user?.id || auth.user.is_anonymous === true) return sandboxFailure(401, "unauthenticated", trace);
    const result = await readOwnedResult(client, auth.user.id, runId);
    if (!result.ok) return sandboxFailure(result.status, result.code, trace);

    let basis;
    if (result.seedId && result.acceptedAt) {
      const lookup = await client.from("account_reality_basis").select("snapshot").eq("seed_id",result.seedId)
        .eq("user_id",auth.user.id).lte("created_at",result.acceptedAt).maybeSingle();
      if (lookup.error) return sandboxFailure(500,"persistence_failed",trace);
      if (lookup.data) basis = accountBasisSchema.parse(lookup.data.snapshot);
    }
    return NextResponse.json({
      ok: true, error_code: null, trace_id: trace,
      completed_at: result.completedAt, projection: basis ? {...result.projection, accountBasis:basis} : result.projection,
    }, { headers: { "cache-control": "no-store" } });
  } catch {
    return sandboxFailure(500, "persistence_failed", trace);
  }
}
