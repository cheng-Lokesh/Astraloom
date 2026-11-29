import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { buildSandboxOverview, type SandboxOverviewSource } from "@/lib/sandbox-overview/overview.server";
import { createEmptyRealityProfileDraft } from "@/lib/reality-profile/profile";
import { DashboardLoadState, readDashboardOverview, SandboxLedger } from "./sandbox-dashboard-client";

const source = (changes: Partial<SandboxOverviewSource> = {}): SandboxOverviewSource => ({
  authenticated: true, seed: null, confirmedPeopleCount: 0, immutableAgentsCount: 0,
  graph: { exists: false, locked: false, edgeCount: 0 }, runningRun: null,
  latestCompletedRun: null, historyCount: 0, hasFeedback: false, ...changes,
});
const render = (changes: Partial<SandboxOverviewSource> = {}) => renderToStaticMarkup(createElement(SandboxLedger, { overview: buildSandboxOverview(source(changes)) }));

describe("account dashboard workspace", () => {
  it("starts with the Figma workspace and one current next action, leaving unknown details empty", () => {
    const html = render();
    expect(html).toContain("把眼前的关键决定，先放进沙盘预演一遍");
    expect(html).toContain("填写这次处境");
    expect(html).not.toContain("打开最近结果");
    expect(html).toContain("现实观察");
    expect(html).toContain("本人记录的现实近况");
    expect(html).toContain('href="/app/reality-profile"');
    expect(html).toContain('data-dashboard-primary="true"');
    expect(html.match(/data-dashboard-primary="true"/g)).toHaveLength(1);
    expect(html).not.toMatch(/林禾|60,000|60000|社区服务的费用|原职业示例工作台/);
    expect(html).not.toContain('href="/app/simulation/result"');
    expect(html).not.toContain('href="/app/simulation/running"');
  });

  it("keeps the full evidence record collapsed without removing classifications or safe sources", () => {
    const profile = createEmptyRealityProfileDraft(2);
    profile.lifeClimate = { classification: "assumption", value: "最近需要兼顾照护", evidenceSummary: "本人整理，仍需复核" };
    const html = render({ seed: { submitted: true }, realityProfile: profile });
    expect(html).toContain('<details data-dashboard-details="true"');
    expect(html).not.toMatch(/<details data-dashboard-details="true"[^>]* open/);
    expect(html).toContain("查看完整资料与依据");
    expect(html).toContain("本人整理，仍需复核");
    expect(html).toContain("分类：假设");
    expect(html).toContain("明确未知");
    expect(html).toContain("沿用我的现实资料");
  });

  it("opens the exact account running and completed records without invented completion counts", () => {
    const html = render({ seed: { submitted: true }, confirmedPeopleCount: 1, immutableAgentsCount: 1,
      graph: { exists: true, locked: true, edgeCount: 0 },
      runningRun: { href: "/app/simulation/running?run_id=current" },
      latestCompletedRun: { status: "completed", completedAt: "2026-11-10T03:00:00Z", href: "/app/simulation/result?run_id=previous" }, historyCount: 2,
    });
    expect(html).toContain('href="/app/simulation/running?run_id=current"');
    expect(html).toContain('href="/app/simulation/result?run_id=previous"');
    expect(html).toContain("推演进行中");
    expect(html).toContain("最近完成的推演");
    expect(html).toContain("历史记录 · 可查看 2 条");
    expect(html.replace(/<[^>]+>/g, "")).not.toMatch(/完成率|准确率|\d+%|待回访 2/);
  });

  it("does not describe feedback presence as completed real-world follow-up", () => {
    const html = render({ hasFeedback: true });
    expect(html).toContain("已有反馈记录");
    expect(html).not.toContain("回访已完成");
    expect(html).not.toContain("待回访 0");
  });

  it("shows owner and resources only from the account overview", () => {
    const profile = createEmptyRealityProfileDraft(1);
    profile.worldInputs.resources = [{ key: "saved-time", label: "每周时间", resourceType: "time", available: 7, unit: "小时", minimum: 1, maximum: 10, usePerTick: null, classification: "fact", evidenceSummary: "本人确认" }];
    const html = render({ realityProfile: profile, peopleItems: [{ key: "person-1", label: "我的已保存称呼", relationship: "self", kind: "user_core" }], immutableAgentsCount: 1 });
    expect(html).toContain("我的已保存称呼");
    expect(html).toContain("7 小时");
    expect(html).not.toContain("saved-time");
    expect(html).not.toContain("person-1");
  });
});

describe("dashboard reads and recovery", () => {
  it("returns sign-in state for a 401 even if its body is not JSON", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("expired", { status: 401 }));
    expect(await readDashboardOverview(fetcher)).toEqual({ phase: "unauthenticated" });
  });

  it("returns sign-in state for an anonymous overview", async () => {
    const overview = buildSandboxOverview(source({ authenticated: false }));
    expect(await readDashboardOverview(vi.fn().mockResolvedValue(Response.json({ ok: true, overview })))).toEqual({ phase: "unauthenticated" });
  });

  it("keeps an API error recoverable and does not show internal error text", async () => {
    const fetcher = vi.fn().mockResolvedValue(Response.json({ ok: false, error_code: "private_internal_diagnostic" }, { status: 503 }));
    const state = await readDashboardOverview(fetcher);
    expect(state).toEqual({ phase: "error" });
    if (state.phase === "ready") throw new Error("An unsuccessful response must not render a workspace");
    const html = renderToStaticMarkup(createElement(DashboardLoadState, { state, onRetry: vi.fn() }));
    expect(html).toContain("重新读取");
    expect(html).not.toContain("private_internal_diagnostic");
    expect(html).not.toContain("最近完成的推演");
  });

  it("can retry the same source after a failure without a local fallback", async () => {
    const overview = buildSandboxOverview(source());
    const fetcher = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(Response.json({ ok: true, overview }));
    expect(await readDashboardOverview(fetcher)).toEqual({ phase: "error" });
    expect(await readDashboardOverview(fetcher)).toEqual({ phase: "ready", overview });
    expect(fetcher.mock.calls.every(call => call[0] === "/api/sandbox-overview")).toBe(true);
  });

  it("turns an incomplete account response into a recoverable error before rendering", async () => {
    const overview = { ...buildSandboxOverview(source()), resources: null };
    expect(await readDashboardOverview(async () => Response.json({ ok: true, overview }))).toEqual({ phase: "error" });
  });

  it("passes cancellation and no-store to the account request and rejects missing overview", async () => {
    const controller = new AbortController();
    const fetcher = vi.fn().mockResolvedValue(Response.json({ ok: true }));
    expect(await readDashboardOverview(fetcher, controller.signal)).toEqual({ phase: "error" });
    expect(fetcher).toHaveBeenCalledWith("/api/sandbox-overview", { cache: "no-store", signal: controller.signal });
  });

  it("renders readable loading and sign-in states with a return destination", () => {
    expect(renderToStaticMarkup(createElement(DashboardLoadState, { state: { phase: "loading" }, onRetry: vi.fn() }))).toContain("正在读取我的沙盘");
    const html = renderToStaticMarkup(createElement(DashboardLoadState, { state: { phase: "unauthenticated" }, onRetry: vi.fn() }));
    expect(html).toContain("登录后继续");
    expect(html).toContain("/login?next=%2Fapp%2Fdashboard");
  });
});
