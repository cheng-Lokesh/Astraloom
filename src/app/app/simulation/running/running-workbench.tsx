"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { CosmicSimulationStage } from "@/components/simulation/cosmic-simulation-stage";
import { AppShell } from "@/components/app-shell";
import { Button, ButtonLink } from "@/components/ui-foundation";
import { createFormalSandboxClient } from "@/lib/formal-sandbox/client";
import { createRunningStatusPoller } from "./running-status-poller";

type Phase =
  | "loading"
  | "draft"
  | "queued"
  | "running"
  | "completed"
  | "blocked"
  | "failed"
  | "error";
type StatusClient = Pick<ReturnType<typeof createFormalSandboxClient>, "status">;

type RunningStatus = {
  phase: Phase;
  statusLabel: string;
  title: string;
  message: string;
  canOpenResult: boolean;
};

export function projectRunningPhase(phase: Phase) {
  if (phase === "loading") {
    return { statusLabel: "正在连接推演引擎", title: "正在加载推演进度…" };
  }
  if (phase === "draft" || phase === "queued") {
    return { statusLabel: "准备就绪", title: "正在为你启动推演…" };
  }
  if (phase === "running") {
    return { statusLabel: "推演进行中", title: "正在推演未来可能走向与转折点…" };
  }
  if (phase === "completed") {
    return { statusLabel: "推演完成", title: "推演完成，正在打开结果…" };
  }
  if (phase === "blocked") {
    return { statusLabel: "暂无法推演", title: "当前内容触发了安全边界" };
  }
  if (phase === "failed") {
    return { statusLabel: "推演中断", title: "这次推演未能顺利完成" };
  }
  return { statusLabel: "暂时无法获取状态", title: "暂时无法读取推演进度" };
}

function runningStatusMessage(phase: Phase) {
  if (phase === "draft" || phase === "queued") return "推演已进入队列，马上开始计算。";
  if (phase === "running") return "系统正在模拟关键人物的互动与可能变化，请稍候片刻。";
  if (phase === "completed") return "所有路径已推演完毕，即将自动进入结果页。";
  if (phase === "blocked") return "该场景涉及高风险主题，暂不支持推演，你可以换一个问题重试。";
  if (phase === "failed") return "推演过程中遇到了一点意外，建议重新发起一次推演。";
  return "网络连接不稳定，请点击下方按钮重试。";
}

function phaseForPersistedStatus(status: string): Phase {
  if (
    status === "draft" ||
    status === "queued" ||
    status === "running" ||
    status === "completed" ||
    status === "blocked" ||
    status === "failed"
  ) {
    return status;
  }
  return "error";
}

export async function readRunningStatus(
  runId: string,
  client: StatusClient = createFormalSandboxClient(),
): Promise<RunningStatus> {
  try {
    const response = await client.status(runId);
    const phase = response.ok ? phaseForPersistedStatus(response.data.run.status) : "error";
    return {
      phase,
      ...projectRunningPhase(phase),
      message: runningStatusMessage(phase),
      canOpenResult: phase === "completed",
    };
  } catch {
    const phase = "error";
    return {
      phase,
      ...projectRunningPhase(phase),
      message: runningStatusMessage(phase),
      canOpenResult: false,
    };
  }
}

export default function RunningWorkbench() {
  return (
    <AppShell fullBleed>
      <Suspense fallback={<RunningSurface phase="loading" />}>
        <RunningController />
      </Suspense>
    </AppShell>
  );
}

export function RunningController() {
  const params = useSearchParams();
  const router = useRouter();
  const runId = params.get("run_id");
  const [latest, setLatest] = useState<{ runId: string; status: RunningStatus } | null>(null);
  const [reading, setReading] = useState(false);
  const pollerRef = useRef<ReturnType<typeof createRunningStatusPoller<RunningStatus>> | null>(
    null,
  );

  useEffect(() => {
    if (!runId) return;
    const poller = createRunningStatusPoller({
      read: () => readRunningStatus(runId),
      onState: (status) => setLatest({ runId, status }),
      onReading: setReading,
      onComplete: () =>
        router.replace(`/app/simulation/result?run_id=${encodeURIComponent(runId)}`),
    });
    pollerRef.current = poller;
    void poller.refresh();
    return () => {
      poller.stop();
      pollerRef.current = null;
    };
  }, [router, runId]);

  if (!runId) return <NoActiveRun />;
  const current = latest?.runId === runId ? latest.status : null;
  return (
    <RunningSurface
      phase={current?.phase ?? "loading"}
      message={current?.message}
      refreshing={reading}
      retry={() => void pollerRef.current?.refresh()}
    />
  );
}

function NoActiveRun() {
  return (
    <main id="main-content" className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8">
      <p className="font-mono text-xs uppercase tracking-[0.14em] text-[var(--evidence-gold)]">
        推演进度
      </p>
      <h1 className="mt-3 text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
        当前没有正在进行的推演
      </h1>
      <p className="mt-3 text-sm leading-7 text-[var(--text-secondary)]">
        你可以发起一次新的推演，或在历史记录中查看过往结果。
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink
          href="/app/new/intake"
          variant="eclipse"
        >
          + 新建推演
        </ButtonLink>
        <ButtonLink href="/app/simulation/running?demo=1" variant="horizon">体验星图示例</ButtonLink>
        <ButtonLink href="/app/archive" variant="secondary" className="min-h-11 sm:!w-auto">
          查看历史推演
        </ButtonLink>
      </div>
    </main>
  );
}

function RunningSurface({
  phase,
  message = "正在读取推演进度…",
  retry,
  refreshing = false,
}: {
  phase: Phase;
  message?: string;
  retry?: () => void;
  refreshing?: boolean;
}) {
  const { title } = projectRunningPhase(phase);
  const failed = phase === "blocked" || phase === "failed";

  return (
    <main id="main-content">
      <CosmicSimulationStage progress={{ title, message, actions: (
        <div className="flex flex-wrap gap-2">
          {retry && phase !== "completed" && (
            <Button variant="horizon" onClick={retry} loading={refreshing} loadingLabel="刷新中…">刷新进度</Button>
          )}
          {failed && <ButtonLink href="/app/new/intake" variant="eclipse">重新发起推演</ButtonLink>}
          <ButtonLink href="/app/dashboard" variant="horizon">返回决策总控台</ButtonLink>
        </div>
      ) }} />
    </main>
  );
}
