import { z } from "zod";

import { outcomesHttp } from "@/lib/formal-sandbox/outcomes/http.server";
import { sandboxFailure, sandboxTrace } from "@/lib/formal-sandbox/http.server";

function requestedRun(request: Request) {
  const params = new URL(request.url).searchParams;
  return params.size === 1 ? z.string().uuid().safeParse(params.get("run_id")).data : undefined;
}

function handle(request: Request, write: boolean) {
  const runId = requestedRun(request);
  if (!runId) return sandboxFailure(422, "invalid_request", sandboxTrace("reality_checkin"));
  return outcomesHttp(request, runId, write);
}

export async function GET(request: Request) { return handle(request, false); }
export async function POST(request: Request) { return handle(request, true); }
