import { testBrowserExecutable } from "@/test/browser-runtime";
import path from "node:path";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { build } from "vite";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const runtime = process.env.CODEX_BROWSER_MODULES ?? (process.cwd() + "/node_modules");
const executablePath = testBrowserExecutable;
type Locator = { waitFor(): Promise<void>; click(): Promise<void>; fill(value: string): Promise<void>; count(): Promise<number>; isChecked(): Promise<boolean>; isDisabled(): Promise<boolean>; nth(index: number): Locator; getAttribute(name: string): Promise<string | null> };
type Page = { setDefaultTimeout(value: number): void; setContent(html: string): Promise<void>; addScriptTag(input: { content: string }): Promise<void>; evaluate<T, A>(fn: (arg: A) => T, arg: A): Promise<T>; getByRole(role: string, input?: { name: string | RegExp; exact?: boolean }): Locator; locator(selector: string): Locator; waitForFunction(fn: () => boolean): Promise<void>; keyboard: { press(key: string): Promise<void> }; close(): Promise<void> };
type Browser = { newPage(input: { viewport: { width: number; height: number } }): Promise<Page>; close(): Promise<void> };
declare global { interface Window { historyOptions?: Record<string, unknown>; historyFixture: { failHistory: boolean; failOlder: boolean; failResult: boolean; holdResult: boolean; historyCalls: Array<{ cursor?: string; horizon?: string }>; resultCalls: string[]; releaseResult?: () => void; unmount(): void } } }

const fixture = `import React from 'react';import {createRoot} from 'react-dom/client';import {ArchiveHistoryClient} from '@/app/app/archive/archive-history-client';globalThis.React=React;
const records=[{id:'first',status:'completed',time_horizon:'30_days',completed_at:'2026-11-01T08:00:00Z'},{id:'second',status:'completed',time_horizon:'90_days',completed_at:'2026-11-02T08:00:00Z'},{id:'third',status:'completed',time_horizon:'30_days',completed_at:'2026-11-03T08:00:00Z'}];
const projection=id=>({participants:[],relationships:[],facts:[],assumptions:[],realityProfile:{status:'frozen',revision:id==='first'?1:2,facts:[{key:'fact-1',label:'当时的安排',statement:id==='first'?'第一份冻结事实':'第二份冻结事实',evidenceSummary:'对应记录本人确认'}],assumptions:[{key:'assumption-1',label:'安排变化',statement:'仍需验证的假设',evidenceSummary:'当时假设'}],unknowns:[{key:'unknown-1',label:'可用时间'}],structuredResources:[],structuredConstraints:[],worldVariables:[]},resourceChanges:[],steps:[],claims:[{key:'claim-1',statement:id==='first'?'第一份条件结论':'第二份条件结论',uncertainty:'模拟不代表现实发生',boundary:'conditional_claim',stepKeys:[],supportingStepKeys:[],participantKeys:[],relationshipKeys:[]}]});
const root=createRoot(document.getElementById('root'));const state=window.historyFixture={failHistory:false,failOlder:false,failResult:false,holdResult:false,historyCalls:[],resultCalls:[],...window.historyOptions,unmount(){root.unmount()},async readHistory(_limit,cursor,horizon){state.historyCalls.push({cursor,horizon});if(state.failHistory||(cursor&&state.failOlder))return{ok:false,status:503,errorCode:'synthetic_failure'};let items=cursor?[records[0],{id:'older',status:'completed',time_horizon:'90_days',completed_at:'2026-10-01T08:00:00Z'}]:records;if(horizon)items=items.filter(item=>item.time_horizon===horizon);return{ok:true,data:{items,next_cursor:cursor||horizon?null:'older-page'}}},async readResult(id){state.resultCalls.push(id);const response=state.failResult?{ok:false,status:503,errorCode:'synthetic_failure'}:{ok:true,data:{projection:projection(id)}};if(state.holdResult)await new Promise(resolve=>state.releaseResult=resolve);return response}};
window.fetch=()=>{throw new Error('This isolated fixture must not make network requests')};root.render(React.createElement(ArchiveHistoryClient,{timeUnavailableLabel:'时间未记录'}));`;

describe.skipIf(!existsSync(path.join(runtime, "playwright")) || !existsSync(executablePath))("history workspace isolated DOM", () => {
  let browser: Browser;
  let code: string;
  let css: string;
  beforeAll(async () => {
    const output = await build({ configFile: false, logLevel: "silent", resolve: { alias: { "@/components/app-shell": "virtual:shell", "@/lib/formal-sandbox/client": "virtual:client", "@": path.join(process.cwd(), "src"), "next/link": "virtual:link" } }, plugins: [{ name: "history-workspace-fixture", resolveId(id) { if (id.startsWith("virtual:")) return `\0${id}`; }, load(id) { if (id === "\0virtual:fixture") return fixture; if (id === "\0virtual:shell") return "export function AppShell({children}){return children}"; if (id === "\0virtual:client") return "export function createFormalSandboxClient(){return {history:(...args)=>window.historyFixture.readHistory(...args),result:id=>window.historyFixture.readResult(id)}}"; if (id === "\0virtual:link") return "import React from 'react';export default function Link(props){return React.createElement('a',props)}"; } }], build: { write: false, minify: false, rollupOptions: { input: "virtual:fixture", output: { format: "iife", name: "HistoryWorkspaceFixture" } } } });
    code = ((Array.isArray(output) ? output[0] : output) as { output: Array<{ type: string; code?: string }> }).output.find(item => item.type === "chunk")!.code!;
    const cssPath = path.join(process.cwd(), "src/app/globals.css");
    const sourceCss = readFileSync(cssPath, "utf8").replace('@import "tailwindcss";', '@import "tailwindcss" source(none);\n@source "./app/archive";\n@source "../components/ui-foundation.tsx";');
    css = (await postcss([tailwind()]).process(sourceCss, { from: cssPath })).css;
    const { chromium } = createRequire(import.meta.url)(path.join(runtime, "playwright")) as { chromium: { launch(input: unknown): Promise<Browser> } };
    browser = await chromium.launch({ executablePath, headless: true });
  }, 30_000);
  afterAll(async () => { await browser?.close(); });

  async function open(width = 375, options: Record<string, unknown> = {}) {
    const page = await browser.newPage({ viewport: { width, height: 812 } });
    page.setDefaultTimeout(3500);
    await page.setContent(`<html lang="zh-CN"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}\n#root{padding:16px;max-width:1200px;margin:auto}</style></head><body><div id="root"></div></body></html>`);
    await page.evaluate(value => { window.historyOptions = value; }, options);
    await page.addScriptTag({ content: code });
    return page;
  }

  it("searches only loaded metadata, clears selection, and restores filters", async () => {
    const page = await open();
    try {
      await page.getByRole("heading", { name: "已保存的近期推演" }).waitFor();
      await page.getByRole("checkbox").nth(0).click();
      await page.getByRole("checkbox").nth(1).click();
      expect(await page.getByRole("button", { name: "比较所选记录", exact: true }).isDisabled()).toBe(false);
      await page.getByRole("searchbox", { name: "搜索已加载记录" }).fill("2026-11-02");
      expect(await page.locator("[data-history-record]").count()).toBe(1);
      expect(await page.getByRole("checkbox").nth(0).isChecked()).toBe(false);
      expect(await page.getByRole("button", { name: "比较所选记录", exact: true }).isDisabled()).toBe(true);
      expect(await page.evaluate(() => window.historyFixture.historyCalls.length, undefined)).toBe(1);
      await page.getByRole("button", { name: "90 天", exact: true }).click();
      await page.waitForFunction(() => window.historyFixture.historyCalls.length === 2);
      await page.getByRole("button", { name: "清除筛选", exact: true }).click();
      await page.waitForFunction(() => document.querySelectorAll("[data-history-record]").length === 3);
      expect(await page.getByRole("button", { name: "全部时间范围", exact: true }).getAttribute("aria-pressed")).toBe("true");
      expect(await page.getByRole("link", { name: "查看长期路径历史", exact: true }).getAttribute("href")).toContain("/app/new/life-climate/b3");
    } finally { await page.close(); }
  });

  it("keeps no-match scope honest and loads older pages without duplicate rows", async () => {
    const page = await open();
    try {
      await page.getByRole("heading", { name: "已保存的近期推演" }).waitFor();
      await page.getByRole("searchbox", { name: "搜索已加载记录" }).fill("2026-10");
      await page.getByRole("heading", { name: "当前已加载记录中没有匹配结果" }).waitFor();
      await page.getByRole("button", { name: "读取较早记录", exact: true }).click();
      await page.waitForFunction(() => document.querySelectorAll("[data-history-record]").length === 1);
      await page.getByRole("button", { name: "清除筛选", exact: true }).click();
      expect(await page.locator("[data-history-record]").count()).toBe(4);
      expect(await page.getByRole("button", { name: "读取较早记录", exact: true }).count()).toBe(0);
    } finally { await page.close(); }
  });

  it("recovers list and pagination failures while retaining loaded records", async () => {
    const page = await open(768, { failHistory: true });
    try {
      await page.getByRole("button", { name: "重新读取历史", exact: true }).waitFor();
      await page.evaluate(() => { window.historyFixture.failHistory = false; window.historyFixture.failOlder = true; }, undefined);
      await page.getByRole("button", { name: "重新读取历史", exact: true }).click();
      await page.getByRole("heading", { name: "已保存的近期推演" }).waitFor();
      await page.getByRole("button", { name: "读取较早记录", exact: true }).click();
      await page.waitForFunction(() => Boolean(document.body.textContent?.includes("较早的记录暂时无法读取")));
      expect(await page.locator("[data-history-record]").count()).toBe(3);
      await page.evaluate(() => { window.historyFixture.failOlder = false; }, undefined);
      await page.getByRole("button", { name: "读取较早记录", exact: true }).click();
      await page.waitForFunction(() => document.querySelectorAll("[data-history-record]").length === 4);
    } finally { await page.close(); }
  });

  for (const width of [375, 768, 1440]) it(`previews own frozen evidence and closes back to its trigger at ${width}px`, async () => {
    const page = await open(width);
    try {
      await page.getByRole("heading", { name: "已保存的近期推演" }).waitFor();
      await page.getByRole("button", { name: "快速预览", exact: true }).nth(0).click();
      await page.getByRole("heading", { name: "当时的现实资料", exact: true }).waitFor();
      const text = await page.evaluate(() => document.querySelector("dialog")?.textContent ?? "", undefined);
      expect(text).toContain("第一份冻结事实"); expect(text).toContain("冻结版本 1"); expect(text).not.toContain("第二份冻结事实");
      expect(await page.getByRole("link", { name: "打开完整结果与现实观察", exact: true }).getAttribute("href")).toBe("/app/simulation/result?run_id=first");
      expect(await page.evaluate(() => { const box = document.querySelector("dialog")!.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1; }, undefined)).toBe(true);
      const scrollPosition = await page.evaluate(() => window.scrollY, undefined);
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => document.activeElement?.getAttribute("href"), undefined)).toBe("/app/simulation/result?run_id=first");
      await page.keyboard.press("Escape");
      expect(await page.getByRole("dialog").count()).toBe(0);
      expect(await page.evaluate(() => document.activeElement === document.querySelectorAll("[data-history-preview]")[0], undefined)).toBe(true);
      expect(await page.evaluate(() => window.scrollY, undefined)).toBe(scrollPosition);
      expect(await page.evaluate(() => [...document.querySelectorAll("[data-history-record]")].every(row => { const box = row.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth; }), undefined)).toBe(true);
      expect(await page.evaluate(() => window.historyFixture.resultCalls, undefined)).toEqual(["first"]);
    } finally { await page.close(); }
  });

  it("retries a preview and ignores an earlier result after closing and opening another record", async () => {
    const page = await open(375, { failResult: true });
    try {
      await page.getByRole("heading", { name: "已保存的近期推演" }).waitFor();
      await page.getByRole("button", { name: "快速预览", exact: true }).nth(0).click();
      await page.getByRole("button", { name: "重新读取预览", exact: true }).waitFor();
      await page.evaluate(() => { window.historyFixture.failResult = false; window.historyFixture.holdResult = true; }, undefined);
      await page.getByRole("button", { name: "重新读取预览", exact: true }).click();
      await page.waitForFunction(() => Boolean(window.historyFixture.releaseResult));
      await page.getByRole("button", { name: "关闭预览", exact: true }).click();
      await page.evaluate(() => { window.historyFixture.holdResult = false; }, undefined);
      await page.getByRole("button", { name: "快速预览", exact: true }).nth(1).click();
      await page.getByRole("heading", { name: "当时的现实资料", exact: true }).waitFor();
      await page.evaluate(() => { window.historyFixture.releaseResult?.(); }, undefined);
      const text = await page.evaluate(() => document.querySelector("dialog")?.textContent ?? "", undefined);
      expect(text).toContain("第二份冻结事实"); expect(text).not.toContain("第一份冻结事实");
    } finally { await page.close(); }
  });

  it("compares two independent snapshots and clears the comparison on search changes", async () => {
    const page = await open(1440);
    try {
      await page.getByRole("heading", { name: "已保存的近期推演" }).waitFor();
      await page.getByRole("checkbox").nth(0).click(); await page.getByRole("checkbox").nth(1).click();
      await page.getByRole("button", { name: "比较所选记录", exact: true }).click();
      await page.getByRole("heading", { name: "两份历史记录并排对照", exact: true }).waitFor();
      const text = await page.evaluate(() => document.body.textContent ?? "", undefined);
      expect(text).toContain("第一份冻结事实"); expect(text).toContain("第二份冻结事实"); expect(text).toContain("不能单凭差异判断因果");
      expect(await page.evaluate(() => window.historyFixture.resultCalls, undefined)).toEqual(["first", "second"]);
      await page.getByRole("searchbox", { name: "搜索已加载记录" }).fill("30");
      expect(await page.getByRole("heading", { name: "两份历史记录并排对照", exact: true }).count()).toBe(0);
    } finally { await page.close(); }
  });
});
