import { testBrowserExecutable } from "@/test/browser-runtime";
import path from "node:path";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildSandboxOverview } from "@/lib/sandbox-overview/overview.server";

const runtime = process.env.CODEX_BROWSER_MODULES ?? (process.cwd() + "/node_modules");
const executablePath = testBrowserExecutable;
type Locator = { waitFor(): Promise<void>; click(): Promise<void>; count(): Promise<number> };
type Page = { setContent(html: string): Promise<void>; addScriptTag(input: { content: string }): Promise<void>; evaluate<T, A>(fn: (arg: A) => T, arg: A): Promise<T>; getByRole(role: string, input: { name: string; exact?: boolean }): Locator; waitForFunction(fn: () => boolean): Promise<void>; close(): Promise<void> };
type Browser = { newPage(): Promise<Page>; close(): Promise<void> };
declare global { interface Window { dashboardFixture: { status: number; hold: boolean }; dashboardRequests: Array<{ url: string; aborted: boolean }>; dashboardRedirects: string[]; releaseDashboard?: () => void; unmountDashboard?: () => void } }

const overview = buildSandboxOverview({ authenticated: true, seed: null, confirmedPeopleCount: 0, immutableAgentsCount: 0, graph: { exists: false, locked: false, edgeCount: 0 }, runningRun: null, latestCompletedRun: null, historyCount: 0, hasFeedback: false });

describe.skipIf(!existsSync(path.join(runtime, "playwright")) || !existsSync(executablePath))("dashboard account recovery mounted DOM", () => {
  let browser: Browser;
  let code: string;
  beforeAll(async () => {
    const fixture = `import React from 'react';import {createRoot} from 'react-dom/client';import {SandboxDashboardClient} from '@/app/app/dashboard/sandbox-dashboard-client';globalThis.React=React;window.dashboardRequests=[];window.dashboardRedirects=[];window.fetch=async(url,init)=>{const request={url:String(url),aborted:false};window.dashboardRequests.push(request);init?.signal?.addEventListener('abort',()=>request.aborted=true);if(String(url)==='/api/sandbox-overview'){if(window.dashboardFixture.hold)await new Promise(resolve=>window.releaseDashboard=resolve);return new Response(JSON.stringify(window.dashboardFixture.status===200?{ok:true,overview:${JSON.stringify(overview)}}:{ok:false,error_code:'internal_private_detail'}),{status:window.dashboardFixture.status});}return new Response(JSON.stringify({ok:false}),{status:503});};const root=createRoot(document.getElementById('root'));window.unmountDashboard=()=>root.unmount();root.render(React.createElement(SandboxDashboardClient));`;
    const result = await build({ configFile: false, logLevel: "silent", resolve: { alias: { "@": path.join(process.cwd(), "src"), "next/link": "virtual:link", "next/navigation": "virtual:navigation" } }, plugins: [{ name: "dashboard-recovery-fixture", resolveId(id) { if (id.startsWith("virtual:")) return `\0${id}`; }, load(id) { if (id === "\0virtual:fixture") return fixture; if (id === "\0virtual:link") return "import React from 'react';export default function Link(props){return React.createElement('a',props)}"; if (id === "\0virtual:navigation") return "const router={replace(url){window.dashboardRedirects.push(url)}};export function useRouter(){return router}"; } }], build: { write: false, minify: false, rollupOptions: { input: "virtual:fixture", output: { format: "iife", name: "DashboardRecovery" } } } });
    const bundle = (Array.isArray(result) ? result[0] : result) as { output: Array<{ type: string; code?: string }> };
    code = bundle.output.find(item => item.type === "chunk")!.code!;
    const { chromium } = createRequire(import.meta.url)(path.join(runtime, "playwright")) as { chromium: { launch(input: unknown): Promise<Browser> } };
    browser = await chromium.launch({ executablePath, headless: true });
  }, 30_000);
  afterAll(async () => { await browser?.close(); });

  async function open(status: number, hold = false) {
    const page = await browser.newPage();
    await page.setContent('<html lang="zh"><body><div id="root"></div></body></html>');
    await page.evaluate(value => { window.dashboardFixture = value; }, { status, hold });
    await page.addScriptTag({ content: code });
    return page;
  }

  it("redirects a 401 to login with the dashboard return destination", async () => {
    const page = await open(401);
    try {
      await page.waitForFunction(() => window.dashboardRedirects.length === 1);
      expect(await page.evaluate(() => window.dashboardRedirects, undefined)).toEqual(["/login?next=%2Fapp%2Fdashboard"]);
      expect(await page.getByRole("link", { name: "登录后继续" }).count()).toBe(1);
      expect(await page.getByRole("heading", { name: "把眼前的关键决定，先放进沙盘预演一遍" }).count()).toBe(0);
    } finally { await page.close(); }
  });

  it("retries from a visible error into the same account workspace and opens its collapsed evidence", async () => {
    const page = await open(503);
    try {
      const retry = page.getByRole("button", { name: "重新读取", exact: true });
      await retry.waitFor();
      expect(await page.evaluate(() => document.body.textContent, undefined)).not.toContain("internal_private_detail");
      await page.evaluate(() => { window.dashboardFixture.status = 200; }, undefined);
      await retry.click();
      await page.getByRole("heading", { name: "把眼前的关键决定，先放进沙盘预演一遍" }).waitFor();
      expect(await page.evaluate(() => document.querySelector("details[data-dashboard-details]")?.hasAttribute("open"), undefined)).toBe(false);
      await page.evaluate(() => { (document.querySelector("details[data-dashboard-details] summary") as HTMLElement).click(); }, undefined);
      expect(await page.evaluate(() => document.querySelector("details[data-dashboard-details]")?.hasAttribute("open"), undefined)).toBe(true);
      expect(await page.evaluate(() => window.dashboardRequests.filter(item => item.url === "/api/sandbox-overview").length, undefined)).toBe(2);
      expect(await page.evaluate(() => document.querySelectorAll("[data-dashboard-primary]").length, undefined)).toBe(1);
      expect(await page.evaluate(() => window.dashboardRedirects, undefined)).toEqual([]);
    } finally { await page.close(); }
  });

  it("cancels an in-flight account read and ignores late login responses after unmount", async () => {
    const page = await open(401, true);
    try {
      await page.waitForFunction(() => Boolean(window.releaseDashboard));
      await page.evaluate(() => { window.unmountDashboard?.(); window.releaseDashboard?.(); }, undefined);
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 50)), undefined);
      expect(await page.evaluate(() => window.dashboardRedirects, undefined)).toEqual([]);
      expect(await page.evaluate(() => window.dashboardRequests[0].aborted, undefined)).toBe(true);
      expect(await page.evaluate(() => document.getElementById("root")?.childElementCount, undefined)).toBe(0);
    } finally { await page.close(); }
  });
});
