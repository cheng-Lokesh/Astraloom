import { describe, expect, it } from "vitest";
import { digestShareToken, isShareToken, issueShareToken, projectShareSummary } from "./share-summary";

describe("read-only sharing", () => {
  it("projects counts and bounded horizon, leaving private text out of the snapshot", () => {
    const summary = projectShareSummary({
      facts: [{ key: "fact-1", statement: "Private salary and employer", boundary: "user_provided_fact" }],
      assumptions: [],
      participants: [{ key: "person-1", label: "Private participant", role: "scenario decision maker" }],
      steps: [], claims: [], strategyPaths: [],
    }, "90_days");
    expect(summary).toEqual({
      horizon: "90_days", people: 1, scenarios: 1, recorded_events: 0, conditional_findings: 0,
      reality_sources: 1, declared_assumptions: 0,
    });
    expect(JSON.stringify(summary)).not.toContain("Private");
  });

  it("issues independent token values and stores their digests", () => {
    const first = issueShareToken();
    expect(isShareToken(first.token)).toBe(true);
    expect(isShareToken("anon-demo")).toBe(false);
    expect(first.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(first.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(first.hash).toBe(digestShareToken(first.token));
    expect(issueShareToken().hash).not.toBe(first.hash);
  });
});
