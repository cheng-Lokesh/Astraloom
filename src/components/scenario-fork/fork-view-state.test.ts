import { describe, expect, it } from "vitest";
import { comparableDemoPair, editForkDraft, forkIssue, initialForkDraft } from "./fork-view-state";
import { calculateForkDemo, forkDemoParent } from "./fork-demo";

describe("single-condition fork UI boundary", () => {
  it("blocks unchanged/invalid conditions and revokes both confirmations on edit without changing the parent", () => {
    const parent = forkDemoParent(false); const frozen = JSON.stringify(parent);
    const draft = initialForkDraft(parent); expect(forkIssue(parent, draft)).toMatch(/相同/);
    expect(forkIssue(parent, { ...draft, value: "NaN" })).toMatch(/数量/);
    const edited = editForkDraft({ ...draft, conditionConfirmed: true, scopeConfirmed: true }, { fieldKey: draft.fieldKey, value: "150" });
    expect(edited.conditionConfirmed).toBe(false); expect(edited.scopeConfirmed).toBe(false); expect(forkIssue(parent, edited)).toBeNull(); expect(JSON.stringify(parent)).toBe(frozen);
  });
  it("does not treat a missing parent amount as zero", () => {
    const parent = forkDemoParent(false); parent.fields[0].value = null;
    expect(forkIssue(parent, { ...initialForkDraft(parent), value: "150" })).toMatch(/未知/);
  });
  it("calculates the declared 4-by-50 difference with exact decimal arithmetic", () => {
    const parent = forkDemoParent(false); const result = calculateForkDemo(false, { ...initialForkDraft(parent), value: "150" });
    expect(result.rows[2]).toMatchObject({ baseline: "800 元", branch: "600 元", difference: "−200 元（算术差异）" });
    expect(calculateForkDemo(false, { ...initialForkDraft(parent), value: "0.100001" }).rows[2].branch).toBe("0.400004 元");
    expect(calculateForkDemo(false, { ...initialForkDraft(parent), value: "100000" }).rows[3].branch).toContain("低于保留底线");
  });
  it("does not show comparison results for mismatched frozen scopes", () => {
    const parent = forkDemoParent(true); const result = calculateForkDemo(true, { ...initialForkDraft(parent), value: "10000" });
    expect(result.rows[2]).toMatchObject({ baseline: "36000 元", branch: "30000 元" }); expect(comparableDemoPair(result)).toBe(true);
    result.branch.window = "五年"; expect(comparableDemoPair(result)).toBe(false);
  });
});
