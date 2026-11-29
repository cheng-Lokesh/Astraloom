import { describe, expect, it } from "vitest";
import { filterLoadedHistory } from "./history-filters";

const runs = [
  { id: "private-first", status: "completed", time_horizon: "30_days", completed_at: "2026-11-01T08:00:00Z" },
  { id: "private-second", status: "completed", time_horizon: "90_days", completed_at: "2026-11-02T08:00:00Z" },
  { id: "private-running", status: "running", time_horizon: "30_days" },
];

describe("loaded history search boundary", () => {
  it("searches only completed metadata in the loaded page", () => {
    expect(filterLoadedHistory(runs, "30 天")).toEqual([runs[0]]);
    expect(filterLoadedHistory(runs, "2026-11-02")).toEqual([runs[1]]);
    expect(filterLoadedHistory(runs, "  ")).toEqual(runs.slice(0, 2));
  });
  it("does not search private IDs or invent titles and follow-up status", () => {
    for (const query of ["private-first", "林禾", "待回访", "已回访"]) expect(filterLoadedHistory(runs, query)).toEqual([]);
  });
  it("keeps invalid or absent dates readable and does not mutate original records", () => {
    const absent = { id: "missing", status: "completed", completed_at: "invalid" };
    expect(filterLoadedHistory([absent], "时间未记录")).toEqual([absent]);
    expect(absent.completed_at).toBe("invalid");
    expect(filterLoadedHistory(runs, "90 天 2026-11-02")).toEqual([runs[1]]);
  });
});
