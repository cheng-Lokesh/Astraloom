import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createEmptyRealityProfileDraft } from "@/lib/reality-profile/profile";
import { classificationCounts, dimensionFields, profileDimensionGroups, profileDimensions } from "./dimension-overview";
import { RealityProfileEditor } from "./profile-editor";

describe("dimension overview and compatible editor selection", () => {
  it("covers all fourteen independent fields exactly once without counting WorldInputs as text facts", () => {
    const keys = profileDimensionGroups.flatMap(group => group.dimensions);
    expect(keys).toHaveLength(14);
    expect(new Set(keys).size).toBe(14);
    expect([...keys].sort()).toEqual(profileDimensions.map(item => item.key).sort());
    const draft = createEmptyRealityProfileDraft();
    draft.worldInputs.resources.push({ key: "time", label: "可用时间", resourceType: "time", available: 8, unit: "小时", minimum: 0, maximum: 12, usePerTick: null, classification: "fact", evidenceSummary: "本人记录" });
    expect(classificationCounts(profileDimensions.flatMap(({ key }) => dimensionFields(draft, key)))).toEqual({ fact: 0, assumption: 0, unknown: 14 });
    draft.goals.push({ value: "保留时间", classification: "assumption", evidenceSummary: "本人计划" });
    expect(classificationCounts(dimensionFields(draft, "goals"))).toEqual({ fact: 0, assumption: 1, unknown: 1 });
  });

  for (const dimension of profileDimensions) it("isolates " + dimension.key + " while retaining its review callback", () => {
    const reviewed: string[] = [];
    const html = renderToStaticMarkup(createElement(RealityProfileEditor, {
      profile: createEmptyRealityProfileDraft(), disabled: false, dimension: dimension.key, onChange: () => undefined,
      renderReview: key => { reviewed.push(key); return createElement("span", null, "review " + key); },
    }));
    expect((html.match(/<select/g) ?? [])).toHaveLength(1);
    expect(reviewed).toHaveLength(1);
    expect(reviewed[0]).toMatch(new RegExp(dimension.key));
    expect(html).not.toContain("新增结构化资源");
    expect(html).toContain("明确未知");
  });
});
