"use client";

import type { FormalOutcomeProjection } from "@/lib/formal-sandbox/outcomes/contracts";

export function RevisitSummary({ projection, prefix }: { projection: FormalOutcomeProjection; prefix: string }) {
  const destinations = [[`${prefix}-target`, "填写本次观察"], [`${prefix}-saved`, "查看已保存观察"], [`${prefix}-criteria`, "核对冻结标准"]] as const;
  return <section aria-label="这份推演的现实回访概览" className="my-5 rounded-md border border-[var(--mf-border)] bg-[var(--mf-surface-soft)] p-4">
    <h3 className="text-lg font-semibold">后来真实发生了什么，由你记录</h3>
    <p className="mt-3 text-sm leading-7">这份推演已读取 {projection.history.length} 条本人观察 · {projection.targets.length} 个观察目标</p>
    <p className="mt-2 text-sm leading-7 text-[var(--text-secondary)]">同一目标可以多次记录；记录条数不表示已完成回访。未填写和不确定的项目继续保留未知。</p>
    <nav aria-label="现实回访内容" className="mt-4 flex flex-wrap gap-2">{destinations.filter(([id]) => projection.targets.length > 0 || id !== `${prefix}-target`).map(([id, label]) => <a key={id} href={`#${id}`} className="inline-flex min-h-11 items-center rounded-md border border-[var(--mf-border)] px-3 py-2 text-sm text-[var(--signal-cyan)] focus-visible:outline focus-visible:outline-2" onClick={event => {
      const target = document.getElementById(id); if (target) { event.preventDefault(); target.focus({ preventScroll: true }); target.scrollIntoView({ block: "start", behavior: "instant" }); }
    }}>{label}</a>)}</nav>
  </section>;
}
