import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServiceRoleSupabaseClient } from "@/lib/supabase/service-role.server";
import { sandboxFailure, sandboxTrace } from "@/lib/formal-sandbox/http.server";
import { archiveRow, whatIfRequest } from "@/lib/formal-what-if/contracts";
import { readWhatIfSource, runWhatIf } from "@/lib/formal-what-if/source.server";

type Params = { params: Promise<{ runId: string }> };
async function handle(request: Request, { params }: Params) {
  const trace = sandboxTrace("what-if");
  const reply = (body: Record<string, unknown>) => NextResponse.json({ ok:true, error_code:null, trace_id:trace, ...body }, { headers: { "cache-control":"no-store" } });
  const fail = (status: number, code: string) => sandboxFailure(status, code, trace);
  try {
    const { runId } = await params;
    if (!z.string().uuid().safeParse(runId).success) return fail(422, "invalid_request");
    const client = await createSupabaseServerClient();
    if (!client) return fail(503, "persistence_failed");
    const { data: auth, error } = await client.auth.getUser();
    if (error || !auth.user || auth.user.is_anonymous) return fail(401, "unauthenticated");
    const owner = auth.user.id;
    const run = await client.from("simulations").select("inputSnapshot:input_snapshot,defaultPlanningSnapshot:result_bundle->defaultPlanningSnapshot").eq("id", runId).eq("user_id", owner)
      .eq("status", "completed").eq("execution_version", "formal-account-sandbox-m1-v1").maybeSingle();
    if (run.error) return fail(503, "persistence_failed");
    if (!run.data) return fail(404, "run_not_found");
    const source = readWhatIfSource(run.data, owner);
    if (request.method === "GET") {
      const offset = z.coerce.number().int().nonnegative().max(1000000).safeParse(new URL(request.url).searchParams.get("offset") ?? 0);
      if (!offset.success) return fail(422, "invalid_request");
      const rows = await client.from("what_if_experiments").select("id,created_at,summary").eq("user_id", owner).eq("run_id", runId)
        .order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset.data, offset.data + 20);
      if (rows.error) return fail(503, "persistence_failed");
      return reply({ options: source?.options ?? [], history: rows.data.slice(0,20).map(row => archiveRow.parse(row)), more: rows.data.length > 20 });
    }
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return fail(422, "invalid_request");
    const parsed = whatIfRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return fail(422, "invalid_request");
    const { requestId, change } = parsed.data;
    const lookup = () => client.from("what_if_experiments").select("id,run_id,variable_key,created_at,summary").eq("user_id", owner).eq("id", requestId).maybeSingle();
    const replay = (row: { run_id: string; variable_key: string; summary: { alternative: string } }) => {
      if (row.run_id !== runId || row.variable_key !== change.variableKey || row.summary.alternative !== change.value) return fail(409, "idempotency_key_content_conflict");
      return reply({ experiment: archiveRow.parse(row) });
    };
    const prior = await lookup();
    if (prior.error) return fail(503, "persistence_failed");
    if (prior.data) return replay(prior.data);
    if (!source) return fail(409, "source_unavailable");
    const result = await runWhatIf(source, parsed.data);
    if (!result.ok) {
      if (result.errorCode === "invalid_experiment_change") return fail(422, result.errorCode);
      if (result.errorCode === "reservation_expired" || result.errorCode === "no_eligible_actions") return fail(409, result.errorCode);
      return fail(500, result.errorCode);
    }
    const writer = getServiceRoleSupabaseClient();
    if (!writer) return fail(503, "persistence_failed");
    const saved = await writer.from("what_if_experiments").insert({ id: requestId, run_id: runId, user_id: owner, variable_key: change.variableKey, summary: result.summary });
    if (saved.error && saved.error.code !== "23505") return fail(503, "persistence_failed");
    const receipt = await lookup();
    if (receipt.error || !receipt.data) return fail(503, "persistence_failed");
    return replay(receipt.data);
  } catch {
    return fail(500, "persistence_failed");
  }
}
export const GET = handle;
export const POST = handle;
