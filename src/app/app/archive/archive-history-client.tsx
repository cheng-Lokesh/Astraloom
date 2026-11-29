"use client";

import { useCallback, useEffect, useId, useReducer, useRef, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { Button, ButtonLink, SurfaceCard } from "@/components/ui-foundation";
import { HistoryComparisonDetails } from "./history-comparison-details";
import { comparisonText } from "./history-comparison-model";
import { filterLoadedHistory, HistoryFilters, historyHorizonLabel, historyTimeLabel } from "./history-filters";
import { HistoryPreview } from "./history-preview";
export { buildHistoryComparisonModel } from "./history-comparison-model";
import {
  createFormalSandboxClient,
  type FormalSandboxResultProjection,
} from "@/lib/formal-sandbox/client";

export type HistoryRun = {
  id: string;
  status: string;
  time_horizon?: string;
  created_at?: string;
  completed_at?: string | null;
};

type ComparisonColumn = {
  run: HistoryRun;
  projection: FormalSandboxResultProjection;
};

type ComparisonColumns = readonly [ComparisonColumn, ComparisonColumn];

type ResultRead =
  | { ok: true; data: { projection: FormalSandboxResultProjection } }
  | { ok: false; status: number; errorCode: string };

type SelectionAction =
  | { type: "toggle"; runId: string; runs: HistoryRun[] }
  | { type: "history_view_changed" };

type ComparisonState =
  | { phase: "idle"; columns: null }
  | { phase: "loading"; columns: null }
  | { phase: "error"; columns: null; message: string }
  | { phase: "ready"; columns: ComparisonColumns };

const initialComparisonState: ComparisonState = { phase: "idle", columns: null };

function completedRuns(items: HistoryRun[]) {
  return items.filter((run) => run.status === "completed");
}

export function normalizeHistoryRunSelection(selectedRunIds: string[], runs: HistoryRun[]) {
  const completedIds = new Set(completedRuns(runs).map((run) => run.id));
  return [...new Set(selectedRunIds.filter((id) => completedIds.has(id)))].slice(0, 2);
}

export function toggleHistoryRunSelection(selectedRunIds: string[], runId: string, runs: HistoryRun[]) {
  const selected = normalizeHistoryRunSelection(selectedRunIds, runs);
  if (!completedRuns(runs).some((run) => run.id === runId)) return selected;
  if (selected.includes(runId)) return selected.filter((id) => id !== runId);
  if (selected.length >= 2) return selected;
  return [...selected, runId];
}

export function historySelectionReducer(selectedRunIds: string[], action: SelectionAction) {
  if (action.type === "history_view_changed") return [];
  return toggleHistoryRunSelection(selectedRunIds, action.runId, action.runs);
}

export async function loadHistoryComparison(
  runs: readonly [HistoryRun, HistoryRun],
  readResult: (runId: string) => Promise<ResultRead>,
): Promise<{ ok: true; columns: ComparisonColumns } | { ok: false }> {
  if (runs[0].id === runs[1].id || runs.some((run) => run.status !== "completed")) {
    return { ok: false };
  }
  try {
    const [first, second] = await Promise.all([readResult(runs[0].id), readResult(runs[1].id)]);
    if (!first.ok || !second.ok) return { ok: false };
    return {
      ok: true,
      columns: [
        { run: runs[0], projection: first.data.projection },
        { run: runs[1], projection: second.data.projection },
      ],
    };
  } catch {
    return { ok: false };
  }
}

function HistoryComparisonColumn({
  column,
  index,
  timeUnavailableLabel,
}: {
  column: ComparisonColumn;
  index: number;
  timeUnavailableLabel: string;
}) {
  const { run, projection } = column;
  return (
    <SurfaceCard className="min-w-0 p-5 sm:p-6">
      <p className="font-mono text-xs text-[var(--evidence-gold)]">记录 {index + 1}</p>
      <h3 className="mt-1.5 text-lg font-semibold text-[var(--text-primary)]">
        {historyHorizonLabel(run.time_horizon)}
      </h3>
      <p className="mt-1 text-xs text-[var(--text-muted)]">
        {historyTimeLabel(run, timeUnavailableLabel)}
      </p>
      <div className="mt-3 text-sm text-[var(--text-secondary)]">
        {projection.realityProfile.status === "frozen" ? <>
          <p>资料版本 {projection.realityProfile.revision}</p>
          {projection.realityProfile.unknowns.map((item) => <p key={item.key}>明确未知 · {comparisonText(item.label)}</p>)}
        </> : <p>这份历史未记录现实资料快照。</p>}
      </div>
      <Button
        onClick={() => window.location.assign(`/app/simulation/result?run_id=${encodeURIComponent(run.id)}`)}
        variant="secondary"
        className="mt-4 !min-h-10 !w-auto px-4 text-xs"
      >
        打开这份结果与现实观察
      </Button>

      <section className="mt-5 border-t border-white/10 pt-4">
        <h4 className="text-sm font-semibold text-[var(--text-primary)]">核心结论</h4>
        {projection.claims.length ? (
          <ul className="mt-3 space-y-2.5">
            {projection.claims.map((claim) => (
              <li key={claim.key} className="rounded-lg border border-white/10 p-3">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {comparisonText(claim.statement)}
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {comparisonText(claim.uncertainty)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-xs text-[var(--text-muted)]">无</p>
        )}
      </section>

      <section className="mt-5 border-t border-white/10 pt-4">
        <h4 className="text-sm font-semibold text-[var(--text-primary)]">关键节点</h4>
        <ol className="mt-3 space-y-2">
          {projection.steps.map((step) => (
            <li key={step.key} className="rounded-lg border border-white/10 p-3 text-sm text-[var(--text-secondary)]">
              <span className="mr-2 font-mono text-xs text-[var(--evidence-gold)]">
                0{step.order}
              </span>
              {comparisonText(step.label)}
            </li>
          ))}
        </ol>
      </section>
    </SurfaceCard>
  );
}

export function HistoryComparisonPanel({
  columns,
  timeUnavailableLabel = "时间不可用",
}: {
  columns: ComparisonColumns;
  timeUnavailableLabel?: string;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="mt-10 border-t border-white/10 pt-8">
      <h2 id={titleId} className="text-xl font-semibold text-[var(--text-primary)]">
        两份历史记录并排对照
      </h2>
      <p className="mt-2 text-sm">两次推演的初始处境或关系网络可能不同。并排查看可以找出差异，不能单凭差异判断因果。</p>
      <HistoryComparisonDetails left={columns[0].projection} right={columns[1].projection} />
      <div className="mt-5 grid min-w-0 gap-4 lg:grid-cols-2">
        {columns.map((column, index) => (
          <HistoryComparisonColumn
            key={column.run.id}
            column={column}
            index={index}
            timeUnavailableLabel={timeUnavailableLabel}
          />
        ))}
      </div>
    </section>
  );
}

export function ArchiveHistoryClient({ timeUnavailableLabel,naturalHistory }: { timeUnavailableLabel: string; naturalHistory?: React.ReactNode }) {
  const [items, setItems] = useState<HistoryRun[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [horizon, setHorizon] = useState<"30_days" | "90_days" | undefined>();
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");
  const [pageLoading, setPageLoading] = useState(false);
  const [selectionMessage, setSelectionMessage] = useState("");
  const [selectedRunIds, dispatchSelection] = useReducer(historySelectionReducer, [] as string[]);
  const [comparison, setComparison] = useState<ComparisonState>(initialComparisonState);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState<HistoryRun | null>(null);
  const historyRequestVersion = useRef(0);
  const comparisonRequestVersion = useRef(0);
  const completedItems = completedRuns(items);
  const visibleItems = filterLoadedHistory(completedItems, query);
  const selectedRuns = normalizeHistoryRunSelection(selectedRunIds, completedItems)
    .map((id) => completedItems.find((run) => run.id === id))
    .filter((run): run is HistoryRun => Boolean(run));

  const clearComparison = useCallback(() => {
    setPreview(null);
    comparisonRequestVersion.current += 1;
    dispatchSelection({ type: "history_view_changed" });
    setSelectionMessage("");
    setComparison(initialComparisonState);
  }, []);

  useEffect(() => {
    const requestVersion = ++historyRequestVersion.current;
    let active = true;
    void createFormalSandboxClient()
      .history(12, undefined, horizon)
      .then((response) => {
        if (!active || requestVersion !== historyRequestVersion.current) return;
        if (!response.ok) {
          setPhase("error");
          setMessage("暂时无法读取历史记录，请重试。");
          return;
        }
        setItems(completedRuns(response.data.items));
        setCursor(response.data.next_cursor);
        setPhase("ready");
      })
      .catch(() => {
        if (!active || requestVersion !== historyRequestVersion.current) return;
        setPhase("error");
        setMessage("暂时无法读取历史记录，请重试。");
      });

    return () => {
      active = false;
      historyRequestVersion.current += 1;
      comparisonRequestVersion.current += 1;
    };
  }, [horizon, reloadVersion]);

  const loadOlder = async () => {
    if (!cursor || pageLoading) return;
    clearComparison();
    const requestVersion = ++historyRequestVersion.current;
    setPageLoading(true);
    setMessage("");
    try {
      const response = await createFormalSandboxClient().history(12, cursor, horizon);
      if (requestVersion !== historyRequestVersion.current) return;
      if (!response.ok) {
        setMessage("较早的记录暂时无法读取，可以重试。");
        return;
      }
      setItems((current) => {
        const existingIds = new Set(current.map((run) => run.id));
        return [
          ...current,
          ...completedRuns(response.data.items).filter((run) => !existingIds.has(run.id)),
        ];
      });
      setCursor(response.data.next_cursor);
    } catch {
      if (requestVersion === historyRequestVersion.current) setMessage("较早的记录暂时无法读取，可以重试。");
    } finally {
      if (requestVersion === historyRequestVersion.current) setPageLoading(false);
    }
  };

  const changeHorizon = (next: "30_days" | "90_days" | undefined) => {
    if (next === horizon) return;
    historyRequestVersion.current += 1;
    clearComparison();
    setItems([]);
    setCursor(null);
    setPhase("loading");
    setPageLoading(false);
    setMessage("");
    setHorizon(next);
  };

  const toggleSelection = (runId: string) => {
    const next = toggleHistoryRunSelection(selectedRunIds, runId, completedItems);
    if (
      next.length === selectedRunIds.length &&
      !selectedRunIds.includes(runId) &&
      selectedRunIds.length === 2
    ) {
      setSelectionMessage("一次最多对比两条记录，请先取消一条。");
      return;
    }
    setSelectionMessage("");
    dispatchSelection({ type: "toggle", runId, runs: completedItems });
    comparisonRequestVersion.current += 1;
    setComparison(initialComparisonState);
  };

  const compareSelected = async () => {
    if (selectedRuns.length !== 2 || comparison.phase === "loading") return;
    const selectedPair: [HistoryRun, HistoryRun] = [selectedRuns[0], selectedRuns[1]];
    const requestVersion = ++comparisonRequestVersion.current;
    setComparison({ phase: "loading", columns: null });
    const client = createFormalSandboxClient();
    const result = await loadHistoryComparison(selectedPair, (runId) => client.result(runId));
    if (requestVersion !== comparisonRequestVersion.current) return;
    if (!result.ok) {
      setComparison({ phase: "error", columns: null, message: "读取对比结果失败，请重试。" });
      return;
    }
    setComparison({ phase: "ready", columns: result.columns });
  };

  const retryHistory = () => {
    historyRequestVersion.current += 1;
    clearComparison();
    setItems([]);
    setCursor(null);
    setPhase("loading");
    setPageLoading(false);
    setMessage("");
    setReloadVersion((value) => value + 1);
  };

  const changeQuery = (value: string) => {
    clearComparison();
    setQuery(value);
  };
  const clearFilters = () => {
    clearComparison();
    setQuery("");
    changeHorizon(undefined);
  };

  return (
    <AppShell>
      <section id="main-content" className="mx-auto w-full min-w-0 max-w-5xl py-6 sm:py-10">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-[var(--evidence-gold)]">
              历史推演
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
              推演档案与复盘
            </h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              随时回看之前的推演结论，或勾选两条记录并排对比。
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <ButtonLink href="/app/new/life-climate/b3" variant="secondary">查看长期路径历史</ButtonLink>
            <ButtonLink
              href="/app/new/intake"
              variant="eclipse"
            >
              + 新建推演
            </ButtonLink>
          </div>
        </header>

        {naturalHistory}
        <div className="mt-5">
          <HistoryFilters
            horizon={horizon}
            query={query}
            loadedCount={completedItems.length}
            visibleCount={visibleItems.length}
            onHorizon={changeHorizon}
            onQuery={changeQuery}
            onClear={clearFilters}
          />
        </div>

        {phase === "loading" ? (
          <p role="status" className="mt-8 text-sm text-[var(--text-secondary)]">
            正在加载历史记录…
          </p>
        ) : null}
        {phase === "error" ? (
          <div className="mt-8">
            <p role="alert" className="text-sm text-[var(--risk-red)]">
              {message || "暂时无法读取历史记录，请重试。"}
            </p>
            <Button onClick={retryHistory} className="mt-4 !min-h-10 !w-auto !text-sm">
              重新读取历史
            </Button>
          </div>
        ) : null}
        {phase === "ready" && completedItems.length === 0 && !cursor ? (
          <div className="mt-6 rounded-xl border border-dashed border-white/15 p-6">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {horizon ? "这个时间范围还没有记录" : "还没有已完成的推演"}
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {horizon ? "可以清除筛选看看全部记录。" : "发起你的第一次推演，完成后会自动保存在这里。"}
            </p>
            <ButtonLink
              href="/app/new/intake"
              className="mt-4 !min-h-10 !w-auto !bg-[var(--signal-cyan)] !px-5 !text-sm !font-semibold !text-[#06111c]"
            >
              + 立即开始推演
            </ButtonLink>
          </div>
        ) : null}

        {completedItems.length > 0 ? (
          <section
            aria-labelledby="history-list-title"
            className="mt-6 min-w-0 rounded-xl border border-white/10 bg-[var(--mf-surface-soft)] p-5 sm:p-6"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 id="history-list-title" className="text-base font-semibold text-[var(--text-primary)]">
                  已保存的近期推演
                </h2>
                <p role="status" className="mt-1 text-xs text-[var(--text-muted)]">
                  已选 {selectedRuns.length} / 2 条用于对比
                </p>
              </div>
              <Button
                onClick={() => void compareSelected()}
                disabled={selectedRuns.length !== 2 || comparison.phase === "loading"}
                loading={comparison.phase === "loading"}
                loadingLabel="加载对比中…"
                className="!min-h-10 !w-full !px-4 !text-xs sm:!w-auto"
              >
                比较所选记录
              </Button>
            </div>

            {selectionMessage ? (
              <p role="status" className="mt-2 text-xs text-[var(--risk-red)]">
                {selectionMessage}
              </p>
            ) : null}

            {visibleItems.length === 0 ? (
              <p className="mt-5 border-t border-white/10 pt-5 text-sm text-[var(--text-muted)]">
                <strong role="heading" aria-level={3}>当前已加载记录中没有匹配结果</strong>。可以调整筛选条件。
              </p>
            ) : (
              <ol className="mt-3 divide-y divide-white/10">
                {visibleItems.map((run) => {
                  const index = completedItems.indexOf(run);
                  const selected = selectedRunIds.includes(run.id);
                  const displayTime = historyTimeLabel(run, timeUnavailableLabel);
                  return (
                    <li
                      key={run.id}
                      data-history-record="true"
                      className="grid min-w-0 gap-3 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                            {historyHorizonLabel(run.time_horizon)}推演 · #{String(index + 1).padStart(2, "0")}
                          </h3>
                          <span className="rounded bg-[var(--verified-green)]/15 px-2 py-0.5 text-[11px] text-[var(--verified-green)]">
                            已完成
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-muted)]">{displayTime}</p>
                        <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => toggleSelection(run.id)}
                            className="h-4 w-4 accent-[var(--signal-cyan)]"
                          />
                          <span>{selected ? "已选入对比" : "勾选对比"}</span>
                        </label>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          data-history-preview="true"
                          onClick={() => setPreview(run)}
                          variant="secondary"
                          className="!min-h-10 !w-auto !px-3.5 !text-xs"
                        >
                          快速预览
                        </Button>
                        <ButtonLink
                          href={`/app/simulation/result?run_id=${encodeURIComponent(run.id)}`}
                          className="!min-h-10 !w-auto !px-3.5 !text-xs"
                        >
                          打开结果 →
                        </ButtonLink>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        ) : null}

        {phase === "ready" && cursor ? (
          <Button
            onClick={() => void loadOlder()}
            disabled={pageLoading}
            loading={pageLoading}
            loadingLabel="加载中…"
            variant="secondary"
            className="mt-5 !min-h-10 !w-auto !px-4 !text-xs"
          >
            读取较早记录
          </Button>
        ) : null}

        {message && phase !== "error" ? (
          <p role="status" className="mt-3 text-xs text-[var(--risk-red)]">
            {message}
          </p>
        ) : null}
        {comparison.phase === "error" ? (
          <p role="alert" className="mt-6 text-sm text-[var(--risk-red)]">
            {comparison.message}
          </p>
        ) : null}
        {comparison.phase === "ready" ? (
          <HistoryComparisonPanel
            columns={comparison.columns}
            timeUnavailableLabel={timeUnavailableLabel}
          />
        ) : null}
        {preview ? (
          <HistoryPreview key={preview.id} run={preview} onClose={() => setPreview(null)} />
        ) : null}
      </section>
    </AppShell>
  );
}
