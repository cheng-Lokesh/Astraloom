type ReadableStatus = { phase: string; canOpenResult: boolean };

/** One request at a time; a stopped watcher can never publish a late response. */
export function createRunningStatusPoller<T extends ReadableStatus>({ read, onState, onComplete, onReading, interval = 3_000 }: {
  read: () => Promise<T>;
  onState: (state: T) => void;
  onComplete: () => void;
  onReading: (reading: boolean) => void;
  interval?: number;
}) {
  let active = true;
  let inFlight = false;
  let finished = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const clearTimer = () => { clearTimeout(timer); timer = undefined; };

  const refresh = async () => {
    if (!active || inFlight || finished) return;
    clearTimer();
    inFlight = true;
    onReading(true);
    try {
      const state = await read();
      if (!active) return;
      onState(state);
      if (state.canOpenResult && state.phase === "completed") {
        finished = true;
        onComplete();
      } else if (state.phase === "queued" || state.phase === "running") {
        timer = setTimeout(() => { void refresh(); }, interval);
      }
    } finally {
      inFlight = false;
      if (active) onReading(false);
    }
  };

  return { refresh, stop: () => { active = false; clearTimer(); } };
}
