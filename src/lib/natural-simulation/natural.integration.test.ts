import { createServerClient } from "@supabase/ssr";
import { expect, it } from "vitest";
const origin = "http://127.0.0.1:31829";
function account() {
  const jar = new Map<string, string>();
  const client = createServerClient(
    "http://127.0.0.1:54321",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
        setAll: (rows) =>
          rows.forEach((row) =>
            row.value ? jar.set(row.name, row.value) : jar.delete(row.name),
          ),
      },
    },
  );
  const request = (url: string, method = "GET", body?: unknown) =>
    fetch(origin + url, {
      method,
      headers: {
        cookie: Array.from(jar, ([k, v]) => k + "=" + v).join("; "),
        "content-type": "application/json",
        origin,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  return { jar, client, request };
}
it.runIf(process.env.ASTRALOOM_LOCAL_ACCOUNT_TEST === "1")(
  "starts from reality and an observation, persists stochastic history and isolates two accounts",
  async () => {
    const a = account(),
      b = account();
    const creds = {
      email: "natural-" + crypto.randomUUID() + "@example.test",
      password: crypto.randomUUID() + "Ab!",
    };
    const bEmail = "natural-" + crypto.randomUUID() + "@example.test";
    const input = {
      reality:
        "阿禾告诉我旧琴谱可以拿去交流。我准备整理散页，下个月带去当地的交流会。",
      question: "接下来可能会因琴谱结识什么人？",
      requestId: crypto.randomUUID(),
      consent: true,
      horizon: 30,
    };
    for (const [acct, email] of [
      [a, creds.email],
      [b, bEmail],
    ] as const) {
      const signup = await acct.client.auth.signUp({
        email,
        password: creds.password,
      });
      expect(signup.data.session).toBeTruthy();
    }
    try {
      const created = await a.request("/api/natural-runs", "POST", input);
      const body = await created.json();
      expect(created.status, JSON.stringify(body)).toBe(201);
      const runUrl = "/app/simulation/natural/" + body.id;
      const again = await a.request("/api/natural-runs", "POST", input);
      expect(again.status).toBe(200);
      expect((await again.json()).id).toBe(body.id);
      expect(
        (
          await a.request("/api/natural-runs", "POST", {
            ...input,
            question: "另一件完全不同的事情会如何发展？",
          })
        ).status,
      ).toBe(409);
      const read = () =>
        a.client
          .from("natural_simulation_runs")
          .select("snapshot")
          .eq("id", body.id)
          .single();
      const snap = (await read()).data!.snapshot;
      expect(snap.paths).toHaveLength(3);
      expect(snap.participants).toContain("阿禾");
      expect(snap.timing.status).toBe("not_configured");
      expect(
        (
          await b.client
            .from("natural_simulation_runs")
            .select("id")
            .eq("id", body.id)
        ).data,
      ).toEqual([]);
      const foreign = await b.request(runUrl);
      expect(await foreign.text()).not.toContain(input.reality);
      const feedbackUrl = "/api/natural-runs/" + body.id + "/observations";
      const note = {
        requestId: crypto.randomUUID(),
        lane: 0,
        eventNumber: 1,
        note: "修谱交流会已结束，我实际收到四份手写批注。",
      };
      expect((await b.request(feedbackUrl, "POST", note)).status).toBe(404);
      expect(
        (await a.request(feedbackUrl, "POST", { ...note, eventNumber: 20 }))
          .status,
      ).toBe(422);
      expect((await a.request(feedbackUrl, "POST", note)).status).toBe(201);
      expect((await a.request(feedbackUrl, "POST", note)).status).toBe(200);
      expect(
        (
          await b.client
            .from("natural_run_observations")
            .select("note")
            .eq("id", note.requestId)
        ).data,
      ).toEqual([]);
      await a.client.auth.signOut();
      await a.client.auth.signInWithPassword(creds);
      expect((await read()).data!.snapshot).toEqual(snap);
      expect(
        (
          await a.client
            .from("natural_run_observations")
            .select("note")
            .eq("id", note.requestId)
            .single()
        ).data?.note,
      ).toBe(note.note);
      if (process.env.ASTRALOOM_BROWSER_ACCOUNT_TEST === "1") {
        const { chromium } = await import("playwright");
        const browser = await chromium.launch({
          executablePath: process.env.CODEX_BROWSER_EXECUTABLE,
        });
        try {
          const ctx = await browser.newContext({
            viewport: { width: 390, height: 844 },
          });
          await ctx.addCookies(
            Array.from(a.jar, ([name, value]) => ({
              name,
              value,
              url: origin,
            })),
          );
          const page = await ctx.newPage();
          await page.goto(origin + runUrl);
          await page.getByRole("link", { name: "带入下次推演" }).click();
          expect(await page.getByLabel("现在的现实情况").inputValue()).toBe(
            input.reality + "\n后来实际发生的事：" + note.note,
          );
          expect(await page.getByLabel("未来想看什么？").inputValue()).toBe(
            input.question,
          );
          await page.goto(origin + "/app/new/intake");
          await page.getByLabel("现在的现实情况").fill(input.reality);
          await page.getByLabel("未来想看什么？").fill(input.question);
          await page
            .getByRole("button", { name: "开始推演", exact: true })
            .click();
          await page.waitForURL(/simulation\/natural\/[\da-f-]+/, {
            timeout: 45000,
          });
          await page.getByRole("heading", { name: "可能走向 3" }).waitFor();
          await page.goto(origin + "/app/archive");
          await page
            .getByRole("link", { name: input.question })
            .first()
            .waitFor();
        } finally {
          await browser.close();
        }
      }
      const source = await a.request("/api/symbolic-lens", "PUT", {
        revision: 0,
        idempotency_key: crypto.randomUUID(),
        operation: "replace_source",
        source: { birthDate: "1993-04-18", birthTime: "08:30" },
        consent: { storage: true, calculation: true, futureAttachment: false },
      });
      expect(source.status).toBeLessThan(300);
      const attached = await a.request(
        "/api/symbolic-lens/future-attachment",
        "PUT",
        { revision: 1, enabled: true, idempotency_key: crypto.randomUUID() },
      );
      expect(attached.status).toBeLessThan(300);
      const lensRun = await a.request("/api/natural-runs", "POST", {
        ...input,
        requestId: crypto.randomUUID(),
      });
      const lensId = await lensRun.json();
      expect(lensRun.status, JSON.stringify(lensId)).toBe(201);
      expect(
        (
          await a.client
            .from("natural_simulation_runs")
            .select("snapshot")
            .eq("id", lensId.id)
            .single()
        ).data?.snapshot.timing.status,
      ).toBe("attached");
      const second = await b.request("/api/natural-runs", "POST", {
        ...input,
        reality: "我独自在山上观星，最近已经连续记录了几次晴天的星图。",
        question: "我的观星记录会如何发展？",
        requestId: crypto.randomUUID(),
      });
      expect(second.status).toBe(201);
      const secondId = (await second.json()).id;
      const secondNote = {
        ...note,
        requestId: crypto.randomUUID(),
        note: "今晚实测时出现了云层，观测中断。",
      };
      expect(
        (
          await b.request(
            "/api/natural-runs/" + secondId + "/observations",
            "POST",
            secondNote,
          )
        ).status,
      ).toBe(201);
      await b.client.auth.signOut();
      await b.client.auth.signInWithPassword({
        email: bEmail,
        password: creds.password,
      });
      expect(
        (
          await b.client
            .from("natural_run_observations")
            .select("note")
            .eq("id", secondNote.requestId)
            .single()
        ).data?.note,
      ).toBe(secondNote.note);
      expect(
        (
          await b.client
            .from("natural_simulation_runs")
            .select("question")
            .eq("id", secondId)
            .single()
        ).data?.question,
      ).toBe("我的观星记录会如何发展？");
      expect(
        (
          await a.client
            .from("natural_simulation_runs")
            .select("id")
            .eq("id", secondId)
        ).data,
      ).toEqual([]);
    } finally {
      for (const acct of [a, b])
        await acct.request("/api/privacy/account", "DELETE", {
          confirmation: "DELETE MY ACCOUNT",
        });
    }
  },
  120000,
);
