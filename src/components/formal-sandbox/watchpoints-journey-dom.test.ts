import { testBrowserExecutable } from "@/test/browser-runtime";
import { createRequire } from "node:module";
import path from "node:path";
import { build } from "vite";
import { describe, expect, it } from "vitest";
import { buildWatchpointTestFixture } from "@/lib/formal-sandbox/outcomes/watchpoint-test-fixtures";

const runtime = process.env.CODEX_BROWSER_MODULES ?? (process.cwd() + "/node_modules");
const executablePath = testBrowserExecutable;
type Locator = { waitFor(): Promise<void>; click(): Promise<void>; check(): Promise<void>; fill(value: string): Promise<void>; selectOption(value: string): Promise<void>; isDisabled(): Promise<boolean>; count(): Promise<number>; nth(index: number): Locator };
type Page = { setDefaultTimeout(value: number): void; setContent(html: string): Promise<void>; addScriptTag(input: { content: string }): Promise<void>; getByLabel(name: string | RegExp): Locator; getByRole(role: string, input: { name: string | RegExp; exact?: boolean }): Locator; evaluate<T>(fn: () => T): Promise<T>; evaluate<T, A>(fn: (arg: A) => T, arg: A): Promise<T>; waitForFunction(fn: () => boolean): Promise<void> };
type Browser = { newPage(options: unknown): Promise<Page>; close(): Promise<void> };
declare global { interface Window { watchpointJourney: { requests: Array<{ url: string; body: unknown }>; status: number; switchRun: (second: boolean) => void; loading: () => void } } }
const fixture = `
import React from 'react'; import {createRoot} from 'react-dom/client';
import {OutcomeObservations} from '@/components/formal-sandbox/outcome-observations';
globalThis.React=React;
let key=10;Object.defineProperty(crypto,'randomUUID',{value:()=>'50000000-0000-4000-8000-'+String(key++).padStart(12,'0')});
const run='60000000-0000-4000-8000-000000000001';
const target={key:'target-1',label:'本人学习投入',status:'not_observable',reason:'整组情景不可评分',observationWindow:{startAt:'2026-01-01T00:00:00Z',horizonEnd:'2099-01-01T00:00:00Z'},canRecordDidNotOccur:false,canRecordTypedObservation:false,correctionAllowed:false,criteriaStatus:'not_recorded',conditions:[]};
const base={lockStatus:'available',assessedAt:'2026-10-19T00:00:00Z',targets:[target],history:[],calibration:{status:'insufficient_data',sampleCount:0,minimumSampleSize:5}};
const root=createRoot(document.getElementById('root'));
const state=window.watchpointJourney={requests:[],status:0,switchRun:second=>root.render(React.createElement(OutcomeObservations,{runId:second?'60000000-0000-4000-8000-000000000002':run}))};
window.fetch=async(url,init)=>{if(init?.method==='POST'){const body=JSON.parse(init.body);state.requests.push({url:String(url),body});if(!state.status)throw new Error('ambiguous network');if(state.status!==200)return new Response(JSON.stringify({ok:false,error_code:state.status===401?'unauthenticated':'forbidden',trace_id:'fixture'}),{status:state.status});return new Response(JSON.stringify({ok:true,idempotent:true,outcomes:{...base,history:[{key:'observation-1',targetKey:body.target_key,observed:'uncertain',recordedAt:'2026-10-19T00:00:00Z',occurredAt:null,source:'user_observation',evidenceSummary:body.evidence_summary,uncertainty:body.uncertainty,backtestStatus:'not_observable',correctionAvailable:false,observations:[],criteriaComparison:{status:'not_recorded',differences:[]}}]}}))}return new Response(JSON.stringify({ok:true,outcomes:base}))};state.switchRun(false);
`;
async function bundleFixture(outcomes?: unknown, result?: unknown, workbench = false, surface = false) {
  let content = outcomes ? fixture.replace(/const base=.+?;\n/, `const base=${JSON.stringify(outcomes)};\n`) : fixture;
  if (result) content = workbench
    ? `import {ResultWorkbench} from '@/app/app/simulation/result/result-workbench';\n${content.replace("React.createElement(OutcomeObservations,{runId:second?", `React.createElement(ResultWorkbench,{projection:${JSON.stringify(result)},runId:second?`)}`
    : content.replace("{runId:second?", `{result:${JSON.stringify(result)},runId:second?`);
  if (surface && result) content = `import {ResultSurface} from '@/app/app/simulation/result/result-workbench';\n${content}\nconst projection=${JSON.stringify(result)};const secondRun='60000000-0000-4000-8000-000000000002';state.switchRun=second=>{const id=second?secondRun:run;root.render(React.createElement(ResultSurface,{runId:id,state:{phase:'ready',runId:id,projection},onRetry:()=>{}}))};state.loading=()=>root.render(React.createElement(ResultSurface,{runId:secondRun,state:{phase:'loading',runId:secondRun},onRetry:()=>{}}));state.switchRun(false);`;
  const built = await build({ configFile: false, logLevel: "silent", resolve: { alias: { "@": path.join(process.cwd(), "src"), "next/link": "virtual:link" } }, plugins: [{ name: "watchpoint-journey", resolveId(id) { if (id.startsWith("virtual:")) return `\0${id}`; }, load(id) { if (id === "\0virtual:fixture") return content; if (id === "\0virtual:link") return "import React from 'react';export default function Link(props){return React.createElement('a',props)}"; } }], build: { write: false, minify: false, rollupOptions: { input: "virtual:fixture", output: { format: "iife", name: "WatchpointJourney" } } } });
  return ((Array.isArray(built) ? built[0] : built) as { output: Array<{ type: string; code?: string }> }).output.find(item => item.type === "chunk")!.code!;
}
describe("mounted observation recovery through the typed browser client", () => {
  it("rejects dangling checkpoint references and prevents observation POST while retaining the Result", async () => {
    const data = await buildWatchpointTestFixture();
    data.outcomes.watchpoints!.items[0].targetKey = "target-999";
    const { chromium } = createRequire(import.meta.url)(path.join(runtime, "playwright")) as { chromium: { launch(input: unknown): Promise<Browser> } };
    const browser = await chromium.launch({ executablePath, headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 375, height: 812 } }); page.setDefaultTimeout(5000);
      await page.setContent('<html><body><div id="root"></div></body></html>');
      await page.addScriptTag({ content: await bundleFixture(data.outcomes, data.projection, true) });
      await page.waitForFunction(() => document.body.textContent?.includes("暂时无法读取观察条件") === true || document.querySelector("textarea") !== null);
      // Exercise the real write affordance if a contradictory DTO leaked through the typed client.
      if (await page.getByLabel("观察依据简述").count()) {
        await page.getByLabel("观察依据简述").fill("本人记录本次实际观察");
        await page.getByLabel(/^我确认以上是本人观察/).check();
        for (let index = 1; index < data.outcomes.targets[0].review!.groups.length; index++) await page.getByRole("button", { name: "下一项（可保留未知）", exact: true }).click();
        await page.getByRole("button", { name: "核对本次复盘", exact: true }).click();
        await page.getByRole("button", { name: "保存本人观察", exact: true }).click();
        await page.getByRole("button", { name: "重试原观察保存", exact: true }).waitFor();
      }
      expect(await page.evaluate(() => window.watchpointJourney.requests)).toHaveLength(0);
      expect(await page.getByRole("button", { name: "保存本人观察", exact: true }).count()).toBe(0);
      expect(await page.evaluate(() => document.body.textContent?.includes("暂时无法读取观察条件"))).toBe(true);
      expect(await page.evaluate(() => document.body.textContent?.includes("数字生命时间线"))).toBe(true);
    } finally { await browser.close(); }
  }, 30_000);
  it("opens only the exact main-path representative sample from the mounted Result timeline", async () => {
    const data = await buildWatchpointTestFixture();
    const point = data.outcomes.watchpoints!.items.find(item => item.kind === "visible_response")!;
    const group = data.outcomes.targets.find(item => item.key === point.targetKey)!.review!.groups.find(item => item.key === point.reviewGroupKey)!;
    const local = data.outcomes.watchpoints!.items.filter(item => item.simulation.sampleKey === point.simulation.sampleKey);
    const index = local.findIndex(item => item.key === point.key);
    const { chromium } = createRequire(import.meta.url)(path.join(runtime, "playwright")) as { chromium: { launch(input: unknown): Promise<Browser> } };
    const browser = await chromium.launch({ executablePath, headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 375, height: 812 } }); page.setDefaultTimeout(5000);
      await page.setContent('<html><body><div id="root"></div></body></html>'); await page.addScriptTag({ content: await bundleFixture(data.outcomes, data.projection, true) });
      await page.getByLabel("选择一条已保存的观察").waitFor();
      await page.getByLabel("采样世界").selectOption(point.simulation.sampleKey);
      expect(await page.getByRole("button", { name: "记录这一步的实际情况", exact: true }).count()).toBe(local.length);
      await page.getByRole("button", { name: "记录这一步的实际情况", exact: true }).nth(index).click();
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe(`记录实际情况 · ${group.label}`);
      const other = point.simulation.sampleKey === "sample-1" ? "sample-2" : "sample-1";
      await page.getByLabel("采样世界").selectOption(other);
      const otherPoints = data.outcomes.watchpoints!.items.filter(item => item.simulation.sampleKey === other);
      expect(await page.getByRole("button", { name: "记录这一步的实际情况", exact: true }).count()).toBe(otherPoints.length);
      expect(await page.evaluate(() => window.watchpointJourney.requests)).toHaveLength(0);
    } finally { await browser.close(); }
  }, 30_000);
  it("keeps unmet resource guards local and leaves an all-unknown later record unknown", async () => {
    const data = await buildWatchpointTestFixture("resource_guard");
    const { chromium } = createRequire(import.meta.url)(path.join(runtime, "playwright")) as { chromium: { launch(input: unknown): Promise<Browser> } };
    const browser = await chromium.launch({ executablePath, headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 375, height: 812 } }); page.setDefaultTimeout(5000);
      await page.setContent('<html><body><div id="root"></div></body></html>'); await page.addScriptTag({ content: await bundleFixture(data.outcomes) });
      await page.getByLabel("选择一条已保存的观察").waitFor(); await page.getByLabel("选择一条已保存的观察").selectOption("observation-1");
      expect(await page.evaluate(() => document.body.textContent?.includes("不满足冻结的资源前提；仅提示复核这项前提"))).toBe(true);
      await page.getByLabel("选择一条已保存的观察").selectOption("observation-2");
      expect(await page.evaluate(() => document.querySelector('section[aria-labelledby]')?.textContent)).not.toContain("不满足冻结的资源前提");
      expect(await page.evaluate(() => document.querySelector('section[aria-labelledby]')?.textContent)).toContain("本条实际观察：未知");
    } finally { await browser.close(); }
  }, 30_000);
  it("rejects malformed or unsafe checkpoint DTOs through the typed client while keeping the original Result", async () => {
    const data = await buildWatchpointTestFixture();
    data.outcomes.watchpoints!.items[0].label = "private token";
    const { chromium } = createRequire(import.meta.url)(path.join(runtime, "playwright")) as { chromium: { launch(input: unknown): Promise<Browser> } };
    const browser = await chromium.launch({ executablePath, headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 375, height: 812 } }); page.setDefaultTimeout(5000);
      await page.setContent('<html><body><div id="root"></div></body></html>'); await page.addScriptTag({ content: await bundleFixture(data.outcomes, data.projection, true) });
      await page.getByRole("alert", { name: "" }).waitFor();
      expect(await page.evaluate(() => document.body.textContent?.includes("暂时无法读取观察条件"))).toBe(true);
      expect(await page.evaluate(() => document.body.textContent?.includes("数字生命时间线"))).toBe(true);
      expect(await page.evaluate(() => document.body.textContent?.includes("private token"))).toBe(false);
      expect(await page.getByRole("button", { name: "保存本人观察", exact: true }).count()).toBe(0);
    } finally { await browser.close(); }
  }, 30_000);
  for (const width of [375, 1280]) it(`navigates exact frozen groups, preserves draft input and compares one independent history record at ${width}px`, async () => {
    const data = await buildWatchpointTestFixture();
    const point = data.outcomes.watchpoints!.items.find(item => item.kind === "visible_response")!;
    const pointIndex = data.outcomes.watchpoints!.items.indexOf(point) + 1;
    const group = data.outcomes.targets.find(item => item.key === point.targetKey)!.review!.groups.find(item => item.key === point.reviewGroupKey)!;
    const { chromium } = createRequire(import.meta.url)(path.join(runtime, "playwright")) as { chromium: { launch(input: unknown): Promise<Browser> } };
    const browser = await chromium.launch({ executablePath, headless: true });
    try {
      const page = await browser.newPage({ viewport: { width, height: 812 } }); page.setDefaultTimeout(5000);
      await page.setContent('<html lang="zh"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font-family:Arial}#root{max-width:1000px;margin:auto;padding:16px}select,input,textarea{box-sizing:border-box;max-width:100%}fieldset{min-width:0}</style><body><div id="root"></div></body></html>'); await page.addScriptTag({ content: await bundleFixture(data.outcomes, data.projection) });
      await page.getByLabel("观察依据简述").waitFor(); await page.getByLabel("观察依据简述").fill("这里保留本人尚未保存的实际输入");
      await page.getByRole("link", { name: "查看已保存观察", exact: true }).click();
      expect(await page.evaluate(() => document.activeElement?.id.endsWith("-saved"))).toBe(true);
      await page.getByRole("link", { name: "核对冻结标准", exact: true }).click();
      expect(await page.evaluate(() => document.activeElement?.id.endsWith("-criteria"))).toBe(true);
      await page.getByRole("link", { name: "填写本次观察", exact: true }).click();
      expect(await page.evaluate(() => document.activeElement?.id.endsWith("-target"))).toBe(true);
      expect(await page.evaluate(() => (document.querySelector("textarea") as HTMLTextAreaElement).value)).toBe("这里保留本人尚未保存的实际输入");
      await page.getByRole("button", { name: `记录这项实际情况 · 检查点 ${pointIndex}`, exact: true }).click();
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe(`记录实际情况 · ${group.label}`);
      expect(await page.evaluate(() => (document.querySelector("textarea") as HTMLTextAreaElement).value)).toBe("这里保留本人尚未保存的实际输入");
      expect(await page.evaluate(() => Array.from(document.querySelectorAll('input[type="checkbox"]')).some(item => (item as HTMLInputElement).checked))).toBe(false);
      expect(await page.evaluate(() => Array.from(document.querySelectorAll('input[type="datetime-local"]')).every(item => (item as HTMLInputElement).value === ""))).toBe(true);
      await page.getByLabel("选择一条已保存的观察").selectOption("observation-1");
      expect(await page.evaluate(() => document.body.textContent?.includes("本条直接可见回应与原先的回应假设不同"))).toBe(true);
      expect(await page.evaluate(() => document.body.textContent?.includes("整体对照仍为未知"))).toBe(true);
      await page.getByLabel("选择一条已保存的观察").selectOption("observation-2");
      const checkpointSection = await page.evaluate(() => document.querySelector('section[aria-labelledby]')?.textContent ?? "");
      expect(checkpointSection).toContain("本条实际观察：未知");
      expect(checkpointSection).not.toContain("本条直接可见回应与原先的回应假设不同");
      expect(checkpointSection).not.toContain("trajectory_cluster_v2_");
      expect(await page.evaluate(() => (document.querySelector("textarea") as HTMLTextAreaElement).value)).toBe("这里保留本人尚未保存的实际输入");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      expect(await page.evaluate(() => window.watchpointJourney.requests)).toHaveLength(0);
    } finally { await browser.close(); }
  }, 30_000);
  it("keeps an unknown append in its original Run when another Run is opened and then restored", async () => {
    const { chromium } = createRequire(import.meta.url)(path.join(runtime, "playwright")) as { chromium: { launch(input: unknown): Promise<Browser> } };
    const browser = await chromium.launch({ executablePath, headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 375, height: 812 } }); page.setDefaultTimeout(5000);
      const data = await buildWatchpointTestFixture();
      // Keep the simple note target, but mount the actual parent surface and its loading transition.
      await page.setContent('<html><body><div id="root"></div></body></html>'); await page.addScriptTag({ content: await bundleFixture(undefined, data.projection, false, true) });
      await page.getByLabel("观察依据简述").waitFor();
      await page.evaluate(statement => (Array.from(document.querySelectorAll('button[aria-pressed]')).find(item => item.textContent?.includes(statement)) as HTMLButtonElement).click(), data.projection.claims[0].statement);
      await page.getByRole("button", { name: "反馈这条结论 · Feedback on this conclusion", exact: true }).nth(0).click();
      await page.getByLabel("补充说明 · Optional note").fill("旧运行的结论评价草稿");
      await page.getByLabel("观察依据简述").waitFor(); await page.getByLabel("观察依据简述").fill("旧运行的待恢复记录"); await page.getByLabel(/^我确认以上是本人观察/).check(); await page.getByRole("button", { name: "保存本人观察", exact: true }).click(); await page.getByRole("button", { name: "重试原观察保存", exact: true }).waitFor();
      await page.evaluate(() => window.watchpointJourney.loading());
      await page.getByRole("status", { name: "" }).waitFor();
      expect(await page.getByRole("button", { name: "重试原观察保存", exact: true }).count()).toBe(0);
      await page.evaluate(() => window.watchpointJourney.switchRun(true));
      await page.getByLabel("观察依据简述").waitFor();
      expect(await page.evaluate(() => Array.from(document.querySelectorAll("textarea")).filter(item => !item.closest("[hidden]")).every(item => item.value === ""))).toBe(true);
      expect(await page.getByLabel("补充说明 · Optional note").count()).toBe(0);
      expect(await page.evaluate(() => document.querySelectorAll('button[aria-pressed="true"]').length)).toBe(0);
      expect(await page.evaluate(() => window.watchpointJourney.requests)).toHaveLength(1);
      await page.evaluate(() => { window.watchpointJourney.switchRun(false); window.watchpointJourney.status = 200; });
      await page.getByLabel("观察依据简述").waitFor();
      expect(await page.evaluate(() => (document.querySelector('textarea[placeholder^="简述本人观察"]') as HTMLTextAreaElement).value)).toBe("旧运行的待恢复记录");
      await page.getByRole("button", { name: "重试原观察保存", exact: true }).click(); await page.getByRole("link", { name: "准备下一次运行，核对并选择观察修正" }).waitFor();
      const requests = await page.evaluate(() => window.watchpointJourney.requests);
      expect(requests).toHaveLength(2); expect(requests[1]).toEqual(requests[0]);
    } finally { await browser.close(); }
  }, 30_000);
  it("shows frozen observation checkpoints from the actual runtime through the typed outcomes client", async () => {
    const data = await buildWatchpointTestFixture();
    expect(data.outcomes.watchpoints?.items.length).toBeGreaterThan(0);
    const { chromium } = createRequire(import.meta.url)(path.join(runtime, "playwright")) as { chromium: { launch(input: unknown): Promise<Browser> } };
    const browser = await chromium.launch({ executablePath, headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 375, height: 812 } }); page.setDefaultTimeout(5000);
      await page.setContent('<html lang="zh"><body><div id="root"></div></body></html>'); await page.addScriptTag({ content: await bundleFixture(data.outcomes) });
      await page.getByLabel("观察目标 · 本人主路径").waitFor();
      expect(await page.evaluate(() => document.body.textContent?.includes("观察检查点与冻结前提复核"))).toBe(true);
    } finally { await browser.close(); }
  }, 30_000);
  for (const status of [401, 403]) it(`retains the complete original request after unknown then HTTP ${status} until its receipt succeeds`, async () => {
    const { chromium } = createRequire(import.meta.url)(path.join(runtime, "playwright")) as { chromium: { launch(input: unknown): Promise<Browser> } };
    const browser = await chromium.launch({ executablePath, headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
      page.setDefaultTimeout(5000);
      await page.setContent('<html lang="zh"><body><div id="root"></div></body></html>'); await page.addScriptTag({ content: await bundleFixture() });
      await page.getByLabel("观察依据简述").waitFor();
      await page.getByLabel("观察依据简述").fill("本人已观察，保存结果尚不清楚");
      await page.getByLabel(/^我确认以上是本人观察/).check();
      await page.getByRole("button", { name: "保存本人观察", exact: true }).click();
      await page.getByRole("button", { name: "重试原观察保存", exact: true }).waitFor();
      await page.evaluate(value => { window.watchpointJourney.status = value; }, status);
      await page.getByRole("button", { name: "重试原观察保存", exact: true }).click();
      await page.waitForFunction(() => window.watchpointJourney.requests.length === 2);
      await page.evaluate(() => { window.watchpointJourney.status = 200; });
      await page.getByRole("button", { name: "重试原观察保存", exact: true }).click();
      // The original implementation clears pending after 401/403 while keeping the draft locked.
      // A third click incorrectly creates a new key: compare complete transport receipts.
      await new Promise(resolve => setTimeout(resolve, 100));
      const requests = await page.evaluate(() => window.watchpointJourney.requests);
      expect(requests).toHaveLength(3);
      expect(requests[1]).toEqual(requests[0]); expect(requests[2]).toEqual(requests[0]);
      await page.getByRole("link", { name: "准备下一次运行，核对并选择观察修正" }).waitFor();
      expect(await page.getByLabel("观察依据简述").isDisabled()).toBe(false);
    } finally { await browser.close(); }
  }, 30_000);
});
