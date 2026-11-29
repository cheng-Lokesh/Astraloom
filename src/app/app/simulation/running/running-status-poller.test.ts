import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRunningStatusPoller } from "./running-status-poller";

const result = (phase: string) => ({ phase, canOpenResult: phase === "completed" });
function setup(read = vi.fn<() => Promise<ReturnType<typeof result>>>()) {
  const onState = vi.fn();
  const onComplete = vi.fn();
  const onReading = vi.fn();
  const poller = createRunningStatusPoller({ read, onState, onComplete, onReading });
  return { ...poller, read, onState, onComplete, onReading };
}

describe("running status refresh lifecycle", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it("polls queued and running states, then opens only the completed result and stops", async () => {
    const watcher = setup(vi.fn().mockResolvedValueOnce(result("queued")).mockResolvedValueOnce(result("running")).mockResolvedValue(result("completed")));
    await watcher.refresh();
    expect(watcher.onComplete).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(3_000);
    expect(watcher.onState).toHaveBeenLastCalledWith(result("running"));
    await vi.advanceTimersByTimeAsync(3_000);
    expect(watcher.onComplete).toHaveBeenCalledTimes(1);
    await watcher.refresh();
    await vi.advanceTimersByTimeAsync(12_000);
    expect(watcher.read).toHaveBeenCalledTimes(3);
    watcher.stop();
  });

  it("does not start overlapping reads when refresh is pressed repeatedly", async () => {
    let resolve!: (value: ReturnType<typeof result>) => void;
    const watcher = setup(vi.fn(() => new Promise<ReturnType<typeof result>>(done => { resolve = done; })));
    const first = watcher.refresh();
    await watcher.refresh();
    await watcher.refresh();
    expect(watcher.read).toHaveBeenCalledTimes(1);
    resolve(result("running"));
    await first;
    expect(watcher.onReading.mock.calls.map(call => call[0])).toEqual([true, false]);
    watcher.stop();
  });

  it("ignores a late completed response after switching runs or leaving the page", async () => {
    let resolve!: (value: ReturnType<typeof result>) => void;
    const oldRun = setup(vi.fn(() => new Promise<ReturnType<typeof result>>(done => { resolve = done; })));
    const pending = oldRun.refresh();
    oldRun.stop();
    const newRun = setup(vi.fn().mockResolvedValue(result("running")));
    await newRun.refresh();
    resolve(result("completed"));
    await pending;
    expect(oldRun.onState).not.toHaveBeenCalled();
    expect(oldRun.onComplete).not.toHaveBeenCalled();
    expect(newRun.onState).toHaveBeenLastCalledWith(result("running"));
    newRun.stop();
  });

  it("cancels scheduled polling on cleanup", async () => {
    const watcher = setup(vi.fn().mockResolvedValue(result("queued")));
    await watcher.refresh();
    watcher.stop();
    await vi.advanceTimersByTimeAsync(30_000);
    await watcher.refresh();
    expect(watcher.read).toHaveBeenCalledTimes(1);
  });

  it.each(["draft", "error", "failed", "blocked"])("pauses automatic reads for %s but allows an explicit retry", async phase => {
    const watcher = setup(vi.fn().mockResolvedValueOnce(result(phase)).mockResolvedValue(result("completed")));
    await watcher.refresh();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(watcher.read).toHaveBeenCalledTimes(1);
    expect(watcher.onComplete).not.toHaveBeenCalled();
    await watcher.refresh();
    expect(watcher.onComplete).toHaveBeenCalledTimes(1);
    watcher.stop();
  });
});
