import { useId } from "react";
import { Button } from "@/components/ui-foundation";
import type { HistoryRun } from "./archive-history-client";

export function historyHorizonLabel(value?: string) {
  return value === "30_days" ? "30 天" : value === "90_days" ? "90 天" : "时间范围未记录";
}

export function historyTimeLabel(run: HistoryRun, unavailable = "时间未记录") {
  const value = run.completed_at ?? run.created_at;
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date) : unavailable;
}

export function filterLoadedHistory(runs: HistoryRun[], query: string) {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return runs.filter(run => {
    if (run.status !== "completed") return false;
    const searchable = `${historyHorizonLabel(run.time_horizon)} ${historyTimeLabel(run)} ${run.completed_at ?? ""} ${run.created_at ?? ""}`.toLocaleLowerCase();
    return terms.every(term => searchable.includes(term));
  });
}

export function HistoryFilters({ horizon, query, loadedCount, visibleCount, onHorizon, onQuery, onClear }: {
  horizon?: "30_days" | "90_days"; query: string; loadedCount: number; visibleCount: number;
  onHorizon: (value?: "30_days" | "90_days") => void; onQuery: (value: string) => void; onClear: () => void;
}) {
  const id = useId();
  return <section aria-label="历史筛选" className="mt-6 space-y-4">
    <div className="flex flex-wrap gap-2" aria-label="推演时间范围">
      {([undefined, "30_days", "90_days"] as const).map(value => <Button key={value ?? "all"} variant={horizon === value ? "secondary" : "ghost"} onClick={() => onHorizon(value)} aria-pressed={horizon === value} className="!min-h-11 !w-auto !px-4 !text-sm">{value ? historyHorizonLabel(value) : "全部时间范围"}</Button>)}
    </div>
    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end">
      <label htmlFor={id} className="block min-w-0 flex-1 text-xs leading-6 text-[var(--text-secondary)]">搜索已加载记录
        <input id={id} type="search" value={query} onChange={event => onQuery(event.target.value)} placeholder="日期或时间范围，例如 2026-11、30 天" aria-describedby={`${id}-scope`} className="mt-1 min-h-11 w-full min-w-0 rounded-md border border-white/15 bg-[var(--mf-surface-soft)] px-3 text-sm text-[var(--text-primary)] outline-offset-2 focus-visible:outline-2 focus-visible:outline-[var(--signal-cyan)]" />
      </label>
      <Button onClick={onClear} variant="secondary" disabled={!horizon && !query} className="!min-h-11 !w-full !px-4 !text-sm sm:!w-auto">清除筛选</Button>
    </div>
    <p id={`${id}-scope`} role="status" className="text-xs leading-6 text-[var(--text-muted)]">当前显示 {visibleCount} / 已加载 {loadedCount} 条。搜索仅覆盖已加载记录的日期和时间范围；读取较早记录后，搜索范围会扩大。</p>
  </section>;
}
