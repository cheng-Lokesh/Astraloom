import { testBrowserExecutable } from "@/test/browser-runtime";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { build } from "vite";
import { describe, expect, it } from "vitest";
import type { RealityProfileDraft } from "@/lib/reality-profile/profile";

type Locator = { click(): Promise<void>; fill(value: string): Promise<void>; selectOption(value: string): Promise<void>; inputValue(): Promise<string>; isDisabled(): Promise<boolean>; count(): Promise<number>; waitFor(): Promise<void>; textContent(): Promise<string | null> };
type Page = { getByRole(role: string, options?: { name: string | RegExp; exact?: boolean }): Locator; getByLabel(label: string | RegExp): Locator; locator(selector: string): Locator; evaluate<T>(fn: () => T): Promise<T>; waitForFunction(fn: () => boolean): Promise<void>; screenshot(input: { path: string; fullPage: boolean }): Promise<void> };
declare global { interface Window { profileUi: { mode: string; requests: RealityProfileDraft[]; navigation: string[]; copied: string; getFails: boolean; server: RealityProfileDraft; resolve(): void; } } }
const fixture = `
import React from 'react';import {createRoot} from 'react-dom/client';
import {RealityProfileClient} from '@/app/app/reality-profile/reality-profile-client';
import {createEmptyRealityProfileDraft} from '@/lib/reality-profile/profile';
import '@/app/globals.css';
globalThis.React=React;
const server=createEmptyRealityProfileDraft(7);
server.resources={classification:'fact',value:'每周保留八小时',evidenceSummary:'本人时间记录'};
server.values=[{classification:'assumption',value:'希望兼顾休息',evidenceSummary:'本人暂定计划'}];
server.worldInputs.resources=[{key:'time',label:'每周时间',resourceType:'time',available:8,unit:'小时',minimum:0,maximum:12,usePerTick:null,classification:'fact',evidenceSummary:'本人记录'}];
const state=window.profileUi={mode:'success',requests:[],navigation:[],copied:'',getFails:false,server,resolve(){}};
Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{state.copied=text;}}});
window.fetch=async(url,init)=>{
 if(init?.method!=='PUT')return state.getFails?new Response('{}',{status:500}):new Response(JSON.stringify({profile:state.server}));
 const body=JSON.parse(init.body);state.requests.push(body);
 if(state.mode==='conflict')return new Response(JSON.stringify({error_code:'reality_profile_conflict'}),{status:409});
 if(state.mode==='error')throw new Error('synthetic transport failure');
 const respond=()=>{state.server={...body,revision:body.revision+1};return new Response(JSON.stringify({profile:state.server}));};
 if(state.mode==='deferred')return new Promise(resolve=>{state.resolve=()=>resolve(respond());});
 return respond();
};
createRoot(document.getElementById('root')).render(React.createElement(RealityProfileClient));
`;
let builtPromise: Promise<{ js: string; css: string }> | undefined;
async function bundle() {
  builtPromise ??= (async () => {
    const built = await build({ configFile: false, logLevel: "silent", resolve: { alias: { "@": path.join(process.cwd(), "src"), "next/link": "virtual:link" } }, plugins: [{ name: "profile-dimensions-fixture", resolveId(id) { if (id.startsWith("virtual:")) return "\0" + id; }, load(id) { if (id === "\0virtual:fixture") return fixture; if (id === "\0virtual:link") return "import React from 'react';export default function Link(p){return React.createElement('a',{...p,onClick:e=>{e.preventDefault();window.profileUi.navigation.push(p.href);}},p.children)}"; } }], build: { write: false, minify: false, rollupOptions: { input: "virtual:fixture", output: { format: "iife" } } } });
    const output = ((Array.isArray(built) ? built[0] : built) as { output: Array<{ type: string; code?: string; source?: string | Uint8Array }> }).output;
    return { js: output.find(item => item.type === "chunk")!.code!, css: output.filter(item => item.type === "asset").map(item => String(item.source)).join("\n") };
  })(); return builtPromise;
}
async function mounted(width: number, run: (page: Page) => Promise<void>) {
  const runtime = process.env.CODEX_BROWSER_MODULES ?? (process.cwd() + "/node_modules");
  const { chromium } = createRequire(import.meta.url)(path.join(runtime, "playwright"));
  const browser = await chromium.launch({ executablePath: testBrowserExecutable, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width, height: 852 } });
    page.setDefaultTimeout(5000);
    const compiled = await bundle();
    await page.route("https://profile.test/**", async (route: { fulfill(value: unknown): Promise<void> }) => route.fulfill({ contentType: "text/html; charset=utf-8", body: '<html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + compiled.css + '</style><body><a href="/app/dashboard" id="shell-home" onclick="event.preventDefault();window.profileUi.navigation.push(this.pathname)">测试壳层首页</a><div id="root" style="padding:16px"></div></body></html>' }));
    await page.goto("https://profile.test/app/reality-profile");
    await page.addScriptTag({ content: compiled.js });
    await page.waitForFunction(() => !document.querySelector<HTMLButtonElement>('button[aria-label="查看资源"]')?.disabled);
    await run(page);
  } finally { await browser.close(); }
}

describe("F02 mounted profile dimensions with synthetic HTTP", () => {
  for (const width of [375, 768, 1440]) it("keeps overview/detail/return and classified unknown responsive at " + width, async () => {
    await mounted(width, async page => {
      expect(await page.locator('button[aria-label^="查看"]').count()).toBe(14);
      expect(await page.locator('[aria-label="资料条目分类统计"]').textContent()).toContain("事实 1 项");
      const artifacts = path.resolve("output/figma-prototype-audit");
      mkdirSync(artifacts, { recursive: true });
      if (width !== 768) await page.screenshot({ path: path.join(artifacts, `frontend-F02-overview-${width}.png`), fullPage: true });
      await page.getByRole("button", { name: "查看资源", exact: true }).click();
      expect(await page.getByLabel("资源可复核描述").inputValue()).toBe("每周保留八小时");
      expect(await page.getByRole("button", { name: "新增结构化资源", exact: true }).count()).toBe(0);
      if (width !== 768) await page.screenshot({ path: path.join(artifacts, `frontend-F02-dimension-${width}.png`), fullPage: true });
      await page.getByLabel("资源可复核描述").fill("每周保留十小时");
      await page.getByRole("button", { name: "返回完整档案", exact: true }).click();
      await page.getByRole("button", { name: "查看资源", exact: true }).click();
      expect(await page.getByLabel("资源可复核描述").inputValue()).toBe("每周保留十小时");
      await page.getByLabel("资源资料类别").selectOption("unknown");
      expect(await page.getByLabel("资源可复核描述").inputValue()).toBe("");
      expect(await page.getByLabel("资源可复核描述").isDisabled()).toBe(true);
      await page.getByRole("button", { name: "保存当前正式链资料", exact: true }).click();
      await page.getByRole("link", { name: "核对并继续调整行动模型", exact: true }).waitFor();
      const submitted = await page.evaluate(() => window.profileUi.requests[0]);
      expect(submitted.resources).toEqual({ classification: "unknown", value: "", evidenceSummary: "明确未知" });
      expect(submitted.worldInputs.resources[0].available).toBe(8);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.getByRole("button", { name: "返回完整档案", exact: true }).click();
      await page.getByRole("button", { name: "核对结构化资源", exact: true }).click();
      await page.getByRole("button", { name: "新增结构化资源", exact: true }).waitFor();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }, 60_000);

  it("blocks duplicate PUT and keeps newer edits when an older successful response arrives", async () => {
    await mounted(375, async page => {
      await page.getByRole("button", { name: "查看资源", exact: true }).click();
      await page.getByLabel("资源可复核描述").fill("提交时的时间安排");
      await page.evaluate(() => { window.profileUi.mode = "deferred"; const button = Array.from(document.querySelectorAll("button")).find(item => item.textContent === "保存当前正式链资料")!; button.click(); button.click(); });
      expect(await page.evaluate(() => window.profileUi.requests.length)).toBe(1);
      await page.getByLabel("资源可复核描述").fill("保存期间继续修改的安排");
      await page.evaluate(() => window.profileUi.resolve());
      await page.waitForFunction(() => document.querySelector('[role="status"]')?.textContent?.includes("新修改尚未保存") === true);
      expect(await page.getByLabel("资源可复核描述").inputValue()).toBe("保存期间继续修改的安排");
      expect(await page.getByRole("link", { name: "核对并继续调整行动模型", exact: true }).count()).toBe(0);
      await page.evaluate(() => { window.profileUi.mode = "success"; });
      await page.getByRole("button", { name: "保存当前正式链资料", exact: true }).click();
      await page.getByRole("link", { name: "核对并继续调整行动模型", exact: true }).waitFor();
      const second = await page.evaluate(() => window.profileUi.requests[1]);
      expect(second.revision).toBe(8);
      expect(second.resources.value).toBe("保存期间继续修改的安排");
    });
  }, 60_000);

  it("retains edits on conflict and only loads server content after explicit discard", async () => {
    await mounted(768, async page => {
      await page.getByRole("button", { name: "查看资源", exact: true }).click();
      await page.getByLabel("资源可复核描述").fill("当前未保存的时间安排");
      await page.evaluate(() => { window.profileUi.mode = "conflict"; window.profileUi.server = { ...window.profileUi.server, revision: 9, resources: { classification: "fact", value: "另一个窗口已保存的安排", evidenceSummary: "本人新记录" } }; });
      await page.getByRole("button", { name: "保存当前正式链资料", exact: true }).click();
      await page.getByRole("button", { name: "核对已保存版本", exact: true }).click();
      await page.getByRole("button", { name: "取消加载，保留修改", exact: true }).waitFor();
      expect(await page.getByLabel("资源可复核描述").inputValue()).toBe("当前未保存的时间安排");
      await page.getByRole("button", { name: "取消加载，保留修改", exact: true }).click();
      await page.getByRole("button", { name: "复制当前修改", exact: true }).click();
      expect(await page.evaluate(() => window.profileUi.copied)).toContain("当前未保存的时间安排");
      await page.getByRole("button", { name: "核对已保存版本", exact: true }).click();
      await page.getByRole("button", { name: "放弃当前修改，加载已保存版本", exact: true }).click();
      expect(await page.getByLabel("资源可复核描述").inputValue()).toBe("另一个窗口已保存的安排");
      expect(await page.getByRole("link", { name: "核对并继续调整行动模型", exact: true }).count()).toBe(0);
    });
  }, 60_000);

  it("guards shell links, preserves edits when cancelled, and requires explicit discard", async () => {
    await mounted(375, async page => {
      await page.getByRole("button", { name: "查看资源", exact: true }).click();
      await page.getByLabel("资源可复核描述").fill("离开前未保存的修改");
      await page.getByRole("link", { name: "测试壳层首页", exact: true }).click();
      await page.getByRole("button", { name: "留在本页，保留修改", exact: true }).waitFor();
      expect(await page.evaluate(() => window.profileUi.navigation)).toEqual([]);
      await page.getByRole("button", { name: "留在本页，保留修改", exact: true }).click();
      expect(await page.getByLabel("资源可复核描述").inputValue()).toBe("离开前未保存的修改");
      await page.getByRole("link", { name: "测试壳层首页", exact: true }).click();
      await page.getByRole("button", { name: "放弃修改并离开", exact: true }).click();
      expect(await page.evaluate(() => window.profileUi.navigation)).toEqual(["/app/dashboard"]);
    });
  }, 60_000);

  it("keeps current input and hides continuation on transport failure", async () => {
    await mounted(375, async page => {
      await page.getByRole("button", { name: "查看资源", exact: true }).click();
      await page.getByLabel("资源可复核描述").fill("网络失败时保留");
      await page.evaluate(() => { window.profileUi.mode = "error"; });
      await page.getByRole("button", { name: "保存当前正式链资料", exact: true }).click();
      await page.waitForFunction(() => document.querySelector('[role="status"]')?.textContent?.includes("无法确认保存结果") === true);
      expect(await page.getByLabel("资源可复核描述").inputValue()).toBe("网络失败时保留");
      expect(await page.getByRole("link", { name: "核对并继续调整行动模型", exact: true }).count()).toBe(0);
    });
  }, 60_000);
});
