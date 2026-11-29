import { testBrowserExecutable } from "@/test/browser-runtime";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { build } from "vite";
import { beforeAll, afterAll, describe, expect, it } from "vitest";

type Locator = { click(): Promise<void>; waitFor(): Promise<void>; count(): Promise<number>; allTextContents(): Promise<string[]> };
type Page = { setContent(html: string): Promise<void>; addScriptTag(input: { content: string }): Promise<void>; getByRole(role: string, options: { name: string; exact?: boolean }): Locator; evaluate<T>(fn: () => T): Promise<T>; keyboard: { press(key: string): Promise<void> }; waitForFunction(fn: () => boolean): Promise<void>; screenshot(input: { path: string }): Promise<void>; close(): Promise<void> };
type Browser = { newPage(options: unknown): Promise<Page>; close(): Promise<void> };
declare global { interface Window { resultNavigationFixture: { setActive(active: boolean): void; nextRun(): void } } }

describe("result navigation and scoped evidence in independently mounted Chrome", () => {
  let browser: Browser;
  let js: string;
  let css: string;
  beforeAll(async () => {
    const fixture = `import React from 'react';import{createRoot}from'react-dom/client';import{EvidenceWorkbenchView,initialFeedbackState,initialTargetedFeedbackState}from'@/app/app/simulation/result/result-workbench';import '@/app/globals.css';globalThis.React=React;
    const noop=()=>{},root=createRoot(document.getElementById('root'));
    const projection={participants:[],relationships:[],facts:[{key:'fact-1',statement:'本次提供的现实资料',boundary:'user_provided_fact'}],assumptions:[],realityProfile:{status:'not_recorded',revision:null,facts:[],assumptions:[],unknowns:[],structuredResources:[],structuredConstraints:[],worldVariables:[]},resourceChanges:[],steps:[{key:'step-1',order:1,label:'直接支持的模拟步骤',kind:'sandbox_simulation',boundary:'simulation_step',participantKeys:[],relationshipKeys:[]},{key:'step-2',order:2,label:'无关步骤不进入抽屉',kind:'sandbox_simulation',boundary:'simulation_step',participantKeys:[],relationshipKeys:[]}],claims:[{key:'claim-1',statement:'第一份运行结论',uncertainty:'条件仍有未知',boundary:'conditional_claim',stepKeys:['step-1'],supportingStepKeys:['step-1'],participantKeys:[],relationshipKeys:[]}]};
    let run=1;function render(active=true){root.render(React.createElement(EvidenceWorkbenchView,{key:run,projection,active,selectedClaimKey:null,onChooseClaim:noop,feedbackState:initialFeedbackState,onCommentChange:noop,onSaveFeedback:noop,targetFeedbackTarget:null,targetFeedbackState:initialTargetedFeedbackState,targetFeedbackSaving:false,onChooseFeedbackTarget:noop,onTargetRatingChange:noop,onTargetCommentChange:noop,onSaveTargetFeedback:noop}))}
    window.resultNavigationFixture={setActive:render,nextRun(){run++;projection.claims[0].statement='第二份运行结论';render()}};render();`;
    const built = await build({ configFile: false, logLevel: "silent", resolve: { alias: { "@": path.resolve("src"), "next/link": "virtual:link" } }, plugins: [{ name: "result-navigation", resolveId(id) { if (id.startsWith("virtual:")) return "\0" + id; }, load(id) { if (id === "\0virtual:fixture") return fixture; if (id === "\0virtual:link") return "import React from'react';export default function Link(p){return React.createElement('a',p)}"; } }], build: { write: false, minify: false, rollupOptions: { input: "virtual:fixture", output: { format: "iife" } } } });
    const result = Array.isArray(built) ? built[0] : built;
    if (!("output" in result)) throw new Error("Expected finished fixture build");
    const entry = result.output.find(item => item.type === "chunk");
    if (!entry) throw new Error("Missing fixture chunk");
    js = entry.code;
    css = result.output.flatMap(item => item.type === "asset" ? [String(item.source)] : []).join("\n");
    const { chromium } = createRequire(import.meta.url)(path.join(process.env.CODEX_BROWSER_MODULES ?? (process.cwd() + "/node_modules"), "playwright")) as { chromium: { launch(options: unknown): Promise<Browser> } };
    browser = await chromium.launch({ executablePath: testBrowserExecutable, headless: true });
  }, 30_000);
  afterAll(async () => { await browser?.close(); });
  async function mounted(width: number) {
    const page = await browser.newPage({ viewport: { width, height: 812 } });
    await page.setContent(`<html lang="zh"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}body{margin:0}#root{padding:24px}</style><body><div id="root"></div><section id="run-outcome-observations" tabindex="-1">测试回访位置</section></body></html>`);
    await page.addScriptTag({ content: js });
    await page.getByRole("navigation", { name: "结果内容" }).waitFor();
    return page;
  }
  it.each([375, 1440])("opens direct evidence, traps focus, closes to original position at %ipx", async width => {
    const page = await mounted(width);
    try {
      await page.getByRole("link", { name: "结论与依据", exact: true }).click();
      expect(await page.evaluate(() => document.activeElement?.id)).toBe("run-result-evidence");
      await page.getByRole("button", { name: "展开结论依据", exact: true }).click();
      const modal = page.getByRole("dialog", { name: "当前结论的依据", exact: true }); await modal.waitFor();
      const text = (await modal.allTextContents()).join(" ");
      expect(text).toContain("直接支持的模拟步骤"); expect(text).not.toContain("无关步骤不进入抽屉");
      expect(text).toContain("没有提供这条结论与每项输入的一一对应关系");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
      expect(await page.evaluate(() => document.querySelector("dialog")?.contains(document.activeElement))).toBe(true);
      mkdirSync("output/figma-prototype-audit/frontend-F05", { recursive: true });
      await page.screenshot({ path: `output/figma-prototype-audit/frontend-F05/evidence-${width}.png` });
      await page.keyboard.press("Escape");
      expect(await modal.count()).toBe(0);
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe("展开结论依据");
      expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
      await page.getByRole("link", { name: "冻结资料", exact: true }).click();
      expect(await page.evaluate(() => (document.getElementById("run-result-inputs") as HTMLDetailsElement)?.open)).toBe(true);
      await page.getByRole("link", { name: "现实回访", exact: true }).click();
      expect(await page.evaluate(() => document.activeElement?.id)).toBe("run-outcome-observations");
    } finally { await page.close(); }
  }, 30_000);
  it("closes old evidence when the result is hidden or another Run is selected", async () => {
    const page = await mounted(375);
    try {
      await page.getByRole("button", { name: "展开结论依据", exact: true }).click();
      await page.evaluate(() => window.resultNavigationFixture.setActive(false));
      await page.waitForFunction(() => !document.querySelector("dialog"));
      await page.evaluate(() => window.resultNavigationFixture.setActive(true));
      expect(await page.getByRole("dialog", { name: "当前结论的依据" }).count()).toBe(0);
      await page.getByRole("button", { name: "展开结论依据", exact: true }).click();
      await page.evaluate(() => window.resultNavigationFixture.nextRun());
      await page.waitForFunction(() => !document.querySelector("dialog"));
      await page.getByRole("button", { name: "展开结论依据", exact: true }).click();
      expect((await page.getByRole("dialog", { name: "当前结论的依据" }).allTextContents()).join(" ")).toContain("第二份运行结论");
    } finally { await page.close(); }
  }, 30_000);
});
