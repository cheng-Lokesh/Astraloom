import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { buildSandboxOverview } from "@/lib/sandbox-overview/overview.server";
import { SandboxLedger } from "./sandbox-dashboard-client";

function renderDashboard() {
  const overview = buildSandboxOverview({
    authenticated: true,
    seed: null,
    confirmedPeopleCount: 0,
    immutableAgentsCount: 0,
    graph: { exists: false, locked: false, edgeCount: 0 },
    runningRun: null,
    latestCompletedRun: null,
    historyCount: 0,
    hasFeedback: false,
  });
  return renderToStaticMarkup(createElement(SandboxLedger, { overview }));
}

describe("Astraloom launch card on the account dashboard", () => {
  it("renders the locked single-tail paths and all eight ornament sectors on the real launch surface", () => {
    const html = renderDashboard();
    expect(html.includes('d="M 314 24 C 344 7, 394 7, 420 26.5"')).toBe(true);
    expect(html.includes('d="M 332 27.5 C 358 39, 394 38, 420 26.5 C 430 22, 439 24, 448 24"')).toBe(true);
    expect(html.match(/transform="rotate\(\d+ 380 24\)"/g)).toHaveLength(8);
    expect(html.includes('d="M 8 29 C 68 8, 178 6, 232 34 C 178 9.2, 68 11, 8 29 Z"')).toBe(true);
  });

  it("keeps the question labeled, 90 days selected by default, and one primary submit", () => {
    const html = renderDashboard();
    expect(html.includes("观测主题")).toBe(true);
    expect(html.match(/type="radio"/g)).toHaveLength(2);
    expect(html).toMatch(/<input[^>]+type="radio"[^>]+checked=""[^>]+value="90_days"/);
    expect(html.match(/data-dashboard-primary="true"/g)).toHaveLength(1);
    expect(html.includes('href="/app/simulation/running?demo=1"')).toBe(true);
  });
});
