import { createServerClient } from "@supabase/ssr";
import { expect, it } from "vitest";
import {
  createSimulationRequestKeys,
  launchAutoSimulation,
  prepareAutoSimulation,
  type AutoSimulateInput,
} from "./orchestrator";

it.runIf(process.env.ASTRALOOM_LOCAL_ACCOUNT_TEST === "1")(
  "runs a solitary decision and an unfamiliar multi-party case using only the supplied world",
  async () => {
    const origin = "http://127.0.0.1:31829";
    const jar = new Map<string, string>();
    const client = createServerClient(
      "http://127.0.0.1:54321",
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
          setAll: (rows) =>
            rows.forEach((row) => {
              if (row.value) jar.set(row.name, row.value);
              else jar.delete(row.name);
            }),
        },
      },
    );
    const signup = await client.auth.signUp({
      email: "scene-" + crypto.randomUUID() + "@example.test",
      password: crypto.randomUUID() + "Aa!",
    });
    if (!signup.data.session)
      throw new Error("Local test account login failed");
    const fetcher: typeof fetch = async (path, init) => {
      const headers = new Headers(init?.headers);
      headers.set(
        "cookie",
        Array.from(jar, ([k, v]) => k + "=" + v).join("; "),
      );
      const response = await fetch(origin + path, { ...init, headers });
      if (!response.ok)
        throw new Error(
          String(path) +
            " " +
            response.status +
            " " +
            (await response.clone().json()).error_code,
        );
      return response;
    };
    try {
      for (const solo of [true, false]) {
        const people = solo ? [] : ["琥珀", "修琴人阿禾"];
        const input: AutoSimulateInput = {
          question: solo
            ? "怎样给自己的田野录音编一个可查找的索引？"
            : "这次展览的琴谱原稿应该怎样分批装箱？",
          situationSummary: solo
            ? "我独自整理十二段溪流录音，已经有纸笔和空白索引卡。目录里出现的招聘标题与此事没有关系。"
            : "参与者：琥珀、修琴人阿禾。有十二张封签，原稿装在三个防潮盒里，我需要在下周开展前核对清单。",
          decisionOptions: solo
            ? "先按录音地点编目"
            : "先登记第一批琴谱；分两次核对手稿",
          timeWindow: "30_days",
          privacyAccepted: true,
          ...(!solo && {
            externalCondition: "展厅已开放",
            scenePlan: {
              resources: [
                {
                  label: "防潮盒",
                  unit: "只",
                  resourceType: "position_availability",
                  available: 3,
                },
                {
                  label: "封签",
                  unit: "张",
                  resourceType: "budget",
                  available: 12,
                },
              ],
              paths: [
                {
                  label: "先核对原稿",
                  steps: [
                    { kind: "ask", person: "修琴人阿禾", text: "首批装几册？" },
                    { kind: "response", signal: "positive" },
                    {
                      kind: "spend",
                      resourceIndex: 0,
                      amount: 2,
                      whileCondition: "展厅已开放",
                    },
                  ],
                },
                {
                  label: "先整理目录",
                  steps: [
                    { kind: "action", text: "按目录整理" },
                    { kind: "spend", resourceIndex: 0, amount: 1 },
                    { kind: "spend", resourceIndex: 1, amount: 4 },
                  ],
                },
              ],
            },
          }),
        };
        const keys = createSimulationRequestKeys();
        const prepared = await prepareAutoSimulation(
          input,
          keys,
          undefined,
          fetcher,
        );
        if (!prepared.ok) throw new Error(prepared.message);
        expect(prepared.data.people.map((p) => p.display_name).sort()).toEqual(
          people.sort(),
        );
        // Expose the failing endpoint in this test while keeping application error messages private.
        const trace: string[] = [];
        const logged: typeof fetch = async (path, init) => {
          trace.push(String(path));
          try {
            return await fetcher(path, init);
          } catch (e) {
            trace.push(String(e));
            throw e;
          }
        };
        const started = await launchAutoSimulation(
          input,
          prepared.data,
          prepared.data.people.map((p) => p.id),
          keys,
          undefined,
          logged,
        );
        if (!started.ok)
          throw new Error(started.message + " " + trace.join(" -> "));
        const result = await (
          await fetcher("/api/sandbox/runs/" + started.data.runId + "/result")
        ).json();
        expect(result.projection.steps.length).toBeGreaterThan(0);
        const graph = await client
          .from("relation_edges")
          .select("relationship_type, weights, confidence")
          .eq("seed_context_id", prepared.data.seedId);
        expect(graph.error).toBeNull();
        const seed = await client
          .from("seed_contexts")
          .select("scenario_type")
          .eq("id", prepared.data.seedId)
          .single();
        expect(seed.data?.scenario_type).toBe("open_situation");
        expect(
          graph.data?.filter((r) => r.relationship_type === "participant"),
        ).toHaveLength(people.length);
        const variants = await client
          .from("agent_profiles")
          .select("display_name")
          .eq("seed_context_id", prepared.data.seedId)
          .eq("agent_type", "user_variant");
        expect(variants.data?.map((agent) => agent.display_name)).toEqual(
          solo ? [] : ["先整理目录"],
        );
        for (const edge of graph.data ?? []) {
          if (edge.relationship_type === "participant") {
            expect(edge.confidence).toBe(0);
            expect(
              Object.values(edge.weights).every((value) => value === 0),
            ).toBe(true);
          }
        }
        if (solo) {
          expect(graph.data).toHaveLength(0);
        } else {
          const alternate = result.projection.strategyPaths[0].projection;
          for (const [path, balance] of [
            [result.projection, 1],
            [alternate, 2],
          ] as const) {
            expect(path.timeline.samples).toHaveLength(3);
            for (const sample of path.timeline.samples) {
              const changes = sample.ticks.flatMap(
                (tick: { event?: { changes: unknown[] } }) =>
                  tick.event?.changes ?? [],
              );
              if (path === alternate)
                expect(changes).toContainEqual(
                  expect.objectContaining({
                    kind: "resource",
                    before: 12,
                    after: 8,
                    unit: "张",
                  }),
                );
              expect(changes).toContainEqual(
                expect.objectContaining({
                  kind: "resource",
                  before: 3,
                  after: balance,
                  unit: "只",
                }),
              );
            }
          }
          const comparison = await (
            await fetcher(
              "/api/sandbox/runs/" + started.data.runId + "/what-if",
              {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                  requestId: crypto.randomUUID(),
                  change: {
                    variableKey: "external-variable-1",
                    value: "展厅暂未开放",
                    confirmedForSimulation: true,
                  },
                }),
              },
            )
          ).json();
          expect(comparison.experiment.summary.samples).toHaveLength(3);
          for (const sample of comparison.experiment.summary.samples) {
            expect(sample).toMatchObject({
              baselineEvents: 3,
              variantEvents: 2,
              divergence: {
                tickIndex: 2,
                originalStep: expect.stringContaining("防潮盒"),
              },
            });
          }
        }
      }
      if (process.env.ASTRALOOM_BROWSER_ACCOUNT_TEST === "1") {
        const { chromium } = await import("playwright");
        const browser = await chromium.launch({
          executablePath: process.env.CODEX_BROWSER_EXECUTABLE,
        });
        try {
          const context = await browser.newContext({
            viewport: { width: 390, height: 844 },
          });
          await context.addCookies(
            Array.from(jar, ([name, value]) => ({ name, value, url: origin })),
          );
          const page = await context.newPage();
          await page.goto(origin + "/app/new/intake?preset=career");
          const question = page.getByLabel("你想回答的问题");
          expect(await question.inputValue()).toBe("");
          await question.fill("我应该如何整理多年累积的植物拓印？");
          await page
            .getByLabel("已经发生的事")
            .fill(
              "我独自在整理植物拓印，已经按日期编号。现在要决定这一周怎么编目。",
            );
          await page.getByLabel(/我同意将这次输入保存/).check();
          await page.getByRole("button", { name: "整理这次推演" }).click();
          await page.getByText(/目前只有本人/).waitFor();
          await page.getByLabel("做法名称").fill("按采集地点编目");
          await page.getByRole("button", { name: "添加另一种做法" }).click();
          await page.getByLabel("做法名称").nth(1).fill("按季节编目");
          await page.getByRole("button", { name: "开启星轨推演" }).click();
          await page.waitForURL(/simulation\/result/, { timeout: 45000 });
          const id = new URL(page.url()).searchParams.get("run_id");
          const saved = await (
            await fetcher("/api/sandbox/runs/" + id + "/result")
          ).json();
          expect(saved.projection.strategyPaths).toHaveLength(1);
        } finally {
          await browser.close();
        }
      }
    } finally {
      await fetcher("/api/privacy/account", {
        method: "DELETE",
        headers: { "content-type": "application/json", origin },
        body: JSON.stringify({ confirmation: "DELETE MY ACCOUNT" }),
      });
    }
  },
  120_000,
);
