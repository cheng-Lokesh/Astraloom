import { createServer } from "node:http";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { expect, it, vi } from "vitest";
import { POST as extract } from "@/app/api/reality-intake/route";
import { POST as search } from "@/app/api/reality-search/route";
import { buildV1Seed } from "@/test/v1-fixtures";
import { buildAccountBasis } from "./account-basis";
import { runRealityIntakeFlow } from "./run-reality-intake-flow";

it.skipIf(process.env.ASTRALOOM_LIVE_PROVIDERS !== "1")("recovers from upstream timeouts with validated live model and search evidence", async () => {
  const seed = buildV1Seed({
    situationSummary: "My team is preparing a reading list about remote work. My manager requested published research on hybrid work and employee retention.",
    questionText: "Which published studies can my team read on hybrid work and employee retention?",
    currentQuestionDescription: "We need to look up published papers about hybrid work and employee retention.",
    recentEvents: "", keyPeopleText: "My manager", decisionOptions: "Choose topics for the reading list.", worries: "",
  });
  const local = createServer(); // Accept requests without replying, to exercise real deadlines.
  local.listen(0, "127.0.0.1");
  await once(local, "listening");
  const origin = "http://127.0.0.1:" + (local.address() as AddressInfo).port;
  const routeFetch: typeof fetch = async (path, init) => {
    const request = new Request("http://localhost" + path, init);
    return path === "/api/reality-intake" ? extract(request) : search(request);
  };
  const run = () => runRealityIntakeFlow({ seedContext: seed, manualRealitySources: [], locale: "en", fetcher: routeFetch });
  try {
    vi.stubEnv("LLM_ENABLED", "true");
    vi.stubEnv("REALITY_SEARCH_ENABLED", "true");
    vi.stubEnv("REALITY_SEARCH_PROVIDER", "generic_http_search");
    const gateway = process.env.REALITY_SEARCH_ENDPOINT;
    expect(gateway, "Set REALITY_SEARCH_ENDPOINT to a live search gateway").toBeTruthy();
    expect(process.env.DEEPSEEK_API_KEY, "Set DEEPSEEK_API_KEY").toBeTruthy();
    // A timeout probe must never send provider credentials to the local server.
    const credential = process.env.DEEPSEEK_API_KEY;
    const searchCredential = process.env.REALITY_SEARCH_API_KEY;
    vi.stubEnv("DEEPSEEK_API_KEY", "timeout-probe");
    vi.stubEnv("REALITY_SEARCH_API_KEY", "");
    vi.stubEnv("DEEPSEEK_BASE_URL", origin);
    vi.stubEnv("REALITY_SEARCH_ENDPOINT", origin);
    const [offline, unavailable] = await Promise.all([run(), search(new Request("http://localhost/api/reality-search", {
      method: "POST", body: JSON.stringify({ locale: "en", primaryDomain: "career",
        searchQuestions: [{ id: "research", question: "Hybrid work research", reason: "Find papers", expectedSourceType: "industry", priority: 60, confidence: 50 }] }),
    })).then(response => response.json())]);
    expect(offline.llmStatus?.fallback).toBe(true);
    expect(unavailable.searchUsed).toBe(false);
    expect(unavailable.validationErrors).toContain("reality_search_fetch_failed");
    vi.stubEnv("DEEPSEEK_BASE_URL", "https://api.deepseek.com");
    vi.stubEnv("DEEPSEEK_API_KEY", credential);
    vi.stubEnv("REALITY_SEARCH_API_KEY", searchCredential);
    vi.stubEnv("REALITY_SEARCH_ENDPOINT", gateway);
    const restored = await run();
    expect(restored.llmStatus?.succeeded, restored.missingExternalInfo.join(" | ")).toBe(true);
    const basis = buildAccountBasis(seed.situationSummary, restored, true);
    expect(basis.aiUsed).toBe(true);
    expect(basis.items.some(item => item.kind === "extracted" && seed.situationSummary.includes(item.source))).toBe(true);
    expect(basis.items.some(item => item.kind === "external" && item.url?.startsWith("https://")), restored.missingExternalInfo.join(" | ")).toBe(true);
  } finally {
    local.closeAllConnections();
    local.close();
    vi.unstubAllEnvs();
  }
}, 150_000);
