import { describe, expect, it, vi } from "vitest";

import { readWorkspaceRun } from "./run-context";

const owned = "49fa7c9b-d364-492f-8b92-db85f94c4284";
const other = "9b808163-42ee-44b5-b209-1d030b3ac7de";
const historyResponse = {
  ok: true as const,
  data: { ok: true as const, items: [{ id: other, status: "queued" }, { id: owned, status: "completed" }], next_cursor: null },
};

describe("decision workspace run selection", () => {
  it("opens the latest completed run, never an in-progress run", async () => {
    const result = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    await readWorkspaceRun(undefined, { history: vi.fn().mockResolvedValue(historyResponse), result });
    expect(result).toHaveBeenCalledExactlyOnceWith(owned);
  });

  it("does not replace an unavailable explicit result with another decision", async () => {
    const result = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    expect(await readWorkspaceRun(other, { history: vi.fn().mockResolvedValue(historyResponse), result })).toEqual({ kind: "missing" });
    expect(result).toHaveBeenCalledExactlyOnceWith(other);
  });

  it("handles an expired account session before reading a result", async () => {
    const result = vi.fn();
    expect(await readWorkspaceRun(owned, { history: vi.fn().mockResolvedValue({ ok: false, status: 401 }), result })).toEqual({ kind: "sign-in" });
    expect(result).not.toHaveBeenCalled();
  });
});
