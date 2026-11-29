import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FormalSandboxResultProjection } from "@/lib/formal-sandbox/client";
import { HistoryPreviewContents } from "./history-preview";

describe("history preview frozen evidence", () => {
  it("keeps a missing historical profile missing instead of filling it from current data", () => {
    const projection: FormalSandboxResultProjection = { participants: [], relationships: [], facts: [], assumptions: [], realityProfile: { status: "not_recorded", revision: null, facts: [], assumptions: [], unknowns: [], structuredResources: [], structuredConstraints: [], worldVariables: [] }, resourceChanges: [], steps: [], claims: [] };
    const html = renderToStaticMarkup(createElement(HistoryPreviewContents, { projection }));
    expect(html).toContain("这份历史未记录现实资料快照，不会用当前档案补回");
    expect(html).toContain("没有可展示的条件性结论");
    expect(html).not.toContain("冻结版本");
    expect(html).not.toMatch(/林禾|当前账户资料|准确率/);
  });
});
