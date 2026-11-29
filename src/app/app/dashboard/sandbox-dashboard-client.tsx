"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Button, ButtonLink, MonolithCard } from "@/components/ui-foundation";
import type { SandboxOverview } from "@/lib/sandbox-overview/overview.server";
import { DashboardWorkspace } from "./dashboard-sections";

type Load =
  | { phase: "loading" }
  | { phase: "error" }
  | { phase: "unauthenticated" }
  | { phase: "ready"; overview: SandboxOverview };

const loginHref = "/login?next=%2Fapp%2Fdashboard";

export function SandboxDashboardClient() {
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    void readDashboardOverview(fetch, controller.signal).then((state) => {
      if (!live) return;
      setLoad(state);
      if (state.phase === "unauthenticated") router.replace(loginHref);
    });
    return () => {
      live = false;
      controller.abort();
    };
  }, [attempt, router]);

  if (load.phase === "ready") return <SandboxLedger overview={load.overview} />;
  return (
    <DashboardLoadState
      state={load}
      onRetry={() => {
        setLoad({ phase: "loading" });
        setAttempt((value) => value + 1);
      }}
    />
  );
}

export async function readDashboardOverview(
  fetcher: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<Exclude<Load, { phase: "loading" }>> {
  try {
    const response = await fetcher("/api/sandbox-overview", {
      cache: "no-store",
      signal,
    });
    if (response.status === 401) return { phase: "unauthenticated" };
    const body = (await response.json().catch(() => null)) as {
      ok?: boolean;
      overview?: SandboxOverview;
    } | null;
    if (!response.ok || body?.ok !== true || !body.overview) return { phase: "error" };
    if (body.overview.authenticated === false) return { phase: "unauthenticated" };
    if (
      body.overview.authenticated !== true ||
      !body.overview.nextAction?.href ||
      !body.overview.people ||
      !body.overview.reality ||
      !body.overview.world
    ) {
      return { phase: "error" };
    }
    return { phase: "ready", overview: body.overview };
  } catch {
    return { phase: "error" };
  }
}

export function DashboardLoadState({
  state,
  onRetry,
}: {
  state: Exclude<Load, { phase: "ready" }>;
  onRetry: () => void;
}) {
  return (
    <main id="main-content" className="mx-auto w-full max-w-5xl py-7 sm:py-10">
      <MonolithCard className="w-full" innerClassName="p-6 sm:p-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[var(--astral-gold)]">
          ASTRALOOM · OBSERVATORY · 我的沙盘
        </p>
        <h1
          className="mt-3 text-2xl font-normal tracking-[0.03em] text-[var(--astral-platinum)] sm:text-3xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          把眼前的选择，先预演一遍
        </h1>
        {state.phase === "loading" ? (
          <>
            <p role="status" className="mt-4 text-sm text-[var(--astral-silver)]">
              正在校准你的星渊推演空间…
            </p>
            <div aria-hidden="true" className="mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
              <div className="h-36 animate-pulse border border-[var(--astral-hair)] bg-[var(--astral-glass-1)] motion-reduce:animate-none" />
              <div className="h-36 animate-pulse border border-[var(--astral-hair)] bg-[var(--astral-glass-1)] motion-reduce:animate-none" />
            </div>
          </>
        ) : state.phase === "unauthenticated" ? (
          <>
            <p role="status" className="mt-4 text-sm leading-7 text-[var(--astral-silver)]">
              请先登录后查看你的个人沙盘。
            </p>
            <ButtonLink href={loginHref} variant="eclipse" className="mt-5 !min-h-11 !w-auto">
              前往登录
            </ButtonLink>
          </>
        ) : (
          <>
            <p role="alert" className="mt-4 text-sm leading-7 text-[var(--astral-crimson)]">
              加载沙盘时遇到一点问题，请重试。
            </p>
            <Button onClick={onRetry} variant="eclipse" className="mt-5 !min-h-11 !w-auto">
              重新加载
            </Button>
          </>
        )}
      </MonolithCard>
    </main>
  );
}

export function SandboxLedger({ overview }: { overview: SandboxOverview }) {
  return (
    <main id="main-content" className="mx-auto w-full max-w-5xl py-6 sm:py-10">
      <DashboardWorkspace overview={overview} />
    </main>
  );
}
