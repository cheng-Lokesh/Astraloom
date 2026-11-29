import type { DemoPair } from "./fork-view-state";
import { comparableDemoPair } from "./fork-view-state";

export function PairedComparison({ pair }: { pair: DemoPair }) {
  if (!comparableDemoPair(pair)) return <p role="alert" className="text-sm leading-7">两侧的父条件、时间或资源边界不一致，不能显示为单项条件对照。</p>;
  return <section aria-label="独立示例差异对照" className="space-y-4">
    <h3 className="text-xl font-semibold">变化来自哪里，逐项看清楚</h3>
    <p className="text-sm leading-7 text-[var(--evidence-gold)]">独立示例 · 浏览器内的条件算术，无后台推演或账户保存。</p>
    <div className="space-y-3">{pair.rows.map(row => <article key={row.label} className="rounded-md border border-[var(--mf-border)] p-4"><h4 className="font-semibold">{row.label}</h4><dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3"><div><dt className="text-[var(--text-secondary)]">固定基线</dt><dd>{row.baseline}</dd></div><div><dt className="text-[var(--text-secondary)]">修改条件</dt><dd>{row.branch}</dd></div><div><dt className="text-[var(--text-secondary)]">变化</dt><dd>{row.difference}</dd></div></dl></article>)}</div>
    <details className="rounded-md bg-[var(--bg-deep-navy)] p-4"><summary className="min-h-11 cursor-pointer py-3 font-semibold">查看示例变化依据</summary><p className="text-sm leading-7">{pair.derivation}</p></details>
    <p className="text-sm leading-7 text-[var(--text-secondary)]">关系、照护效果和真实费用仍未知。这里只展示明确假设下的数量差异，不表示现实节省或成功概率。</p>
  </section>;
}
