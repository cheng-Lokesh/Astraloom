import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildSandboxOverview } from "@/lib/sandbox-overview/overview.server";
import { overviewRelationMap } from "./relation-map-adapters";
import { FormalRelationMap } from "./formal-relation-map";

function overview() {
  return buildSandboxOverview({ authenticated: true, seed: { submitted: true }, confirmedPeopleCount: 3, immutableAgentsCount: 3, graph: { exists: true, locked: true, edgeCount: 1 }, runningRun: null, latestCompletedRun: null, historyCount: 0, hasFeedback: false,
    peopleItems: [{ key: "person-1", label: "本人", kind: "user_core", relationship: "本人" }, { key: "person-2", label: "同名人物", kind: "npc", relationship: "工作" }, { key: "person-3", label: "同名人物", kind: "npc", relationship: "家庭" }],
    relationItems: [{ key: "relation-1", fromPersonKey: "person-1", toPersonKey: "person-3", label: "家庭关系" }],
  });
}

describe("safe relationship map adapter", () => {
  it("keeps same-name people distinct using the supplied endpoint keys", () => {
    const model = overviewRelationMap(overview());
    expect(model.nodes.filter(item => item.label === "同名人物")).toHaveLength(2);
    expect(model.edges[0].to).toBe("person-3");
    expect(model.nodes.find(item => item.key === model.edges[0].to)?.description).toBe("家庭");
    expect(model.edges[0].fields.every(field => field.value === "当前投影未建模")).toBe(true);
  });
  it("omits an unresolved relation instead of linking a same-name placeholder", () => {
    const data = overview(); data.relations.items[0].toPersonKey = "person-5";
    expect(overviewRelationMap(data).edges).toEqual([]);
  });
  it("renders read-only controls and both list labels without leaking ordinal keys", () => {
    const html = renderToStaticMarkup(createElement(FormalRelationMap, { model: overviewRelationMap(overview()) }));
    expect(html).toContain("人物列表"); expect(html).toContain("关系列表"); expect(html).toContain("聚焦所选人物");
    expect(html).not.toContain("person-3"); expect(html).not.toContain("relation-1");
    expect(html).not.toMatch(/type="range"|contenteditable|draggable="true"/);
  });
});
