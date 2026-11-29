import { expect, it } from "vitest";
import { businessFixture } from "@/lib/life-climate/b3/business.test-fixtures";
import { buildLifeClimateB3Run } from "@/lib/life-climate/b3/engine";
import { projectLifeClimateB3Run } from "@/lib/life-climate/b3/contracts";
import { longForkParent } from "./fork-adapters";

it("does not copy alternative-only learning assumptions into a baseline fork", async () => {
  const { source, request } = businessFixture();
  const record = { id: "20000000-0000-4000-8000-000000000001", created_at: "2026-10-20T00:00:00Z", profile_revision: 7, result: projectLifeClimateB3Run(await buildLifeClimateB3Run(source, request)) };
  const before = JSON.stringify(record);
  const baseline = longForkParent(record, "baseline");
  const moved = longForkParent(record, "move-first");
  expect(baseline.fields.some(field => field.key === "salary-year")).toBe(true);
  expect(baseline.fields.some(field => field.key === "learning-cost")).toBe(false);
  expect(moved.fields.some(field => field.key === "learning-cost")).toBe(true);
  expect(moved.windowLabel).toBe("三年 · 三个年度");
  expect(JSON.stringify(record)).toBe(before);
});
