import { afterEach, expect, it, vi } from "vitest";
import { createWorkspaceStore } from "./store";

afterEach(() => vi.unstubAllGlobals());

it("restores only the current account's pins, checklist and active run in a shared browser", () => {
  function storage() {
    const items = new Map<string, string>();
    return { getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => items.set(key, value),
      removeItem: (key: string) => items.delete(key) };
  }
  vi.stubGlobal("localStorage", storage());
  vi.stubGlobal("sessionStorage", storage());
  vi.stubGlobal("window", new EventTarget());
  const run = "22222222-2222-4222-8222-222222222222";
  const pending = createWorkspaceStore(undefined);
  pending.togglePin(run);
  pending.selectRun(run);
  expect(createWorkspaceStore(null).readRun()).toBeNull();
  expect(createWorkspaceStore(null).readLocal().pinnedRuns).toEqual([]);
  const a = createWorkspaceStore("a");
  const b = createWorkspaceStore("b");
  a.togglePin(run);
  a.selectRun(run);
  a.changeChecklist(run, () => [{ id: "1", text: "甲的安排", done: false }]);
  expect(b.readLocal()).toMatchObject({ pinnedRuns: [], checklists: {} });
  expect(b.readRun()).toBeNull();
  expect(createWorkspaceStore("a").readLocal().checklists[run][0].text).toBe("甲的安排");
  b.togglePin(run);
  a.clearWorkspace();
  expect(a.readRun()).toBeNull();
  expect(createWorkspaceStore("a").readLocal().checklists).toEqual({});
  expect(b.readLocal().pinnedRuns).toEqual([run]);
});
