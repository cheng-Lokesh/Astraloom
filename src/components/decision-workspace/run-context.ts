import { createFormalSandboxClient, type FormalSandboxResultProjection } from "@/lib/formal-sandbox/client";

type Client = Pick<ReturnType<typeof createFormalSandboxClient>, "history" | "result">;
type CompletedRun = { id: string; completed_at?: string | null; time_horizon?: "30_days" | "90_days" };

export type WorkspaceRun =
  | { kind: "sign-in" | "missing" | "error" }
  | { kind: "ready"; runId: string; runs: CompletedRun[]; projection: FormalSandboxResultProjection };

export async function readWorkspaceRun(requestedId: string | undefined, client: Client): Promise<WorkspaceRun> {
  try {
    const history = await client.history();
    if (!history.ok && history.status === 401) return { kind: "sign-in" };
    const runs = history.ok ? history.data.items.filter(run => run.status === "completed") : [];
    const runId = requestedId ?? runs[0]?.id;
    if (!runId) return { kind: history.ok ? "missing" : "error" };

    const result = await client.result(runId);
    if (result.ok) return { kind: "ready", runId, runs, projection: result.data.projection };
    if (result.status === 401) return { kind: "sign-in" };
    if (result.status === 404) return { kind: "missing" };
    return { kind: "error" };
  } catch {
    return { kind: "error" };
  }
}

export const describeRunDate = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Shanghai",
});

export function runOptionLabel(run: CompletedRun) {
  const date = run.completed_at ? new Date(run.completed_at) : null;
  const time = date && Number.isFinite(date.getTime()) ? describeRunDate.format(date) : "时间未记录";
  const horizon = run.time_horizon === "30_days" ? "30 天" : run.time_horizon === "90_days" ? "90 天" : "周期未记录";
  return `${time} · ${horizon}`;
}
