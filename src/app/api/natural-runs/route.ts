import { launchNaturalRun } from "@/lib/natural-simulation/run.server";
export const maxDuration = 180;
export async function POST(request: Request) {
  try {
    return await launchNaturalRun(request);
  } catch {
    return Response.json(
      {
        trace_id: crypto.randomUUID(),
        error_code: "run_unavailable",
        error: "推演暂时无法保存。请重试，本次提交会沿用同一条记录。",
      },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
