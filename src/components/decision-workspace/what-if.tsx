"use client";

import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink, SurfaceCard } from "@/components/ui-foundation";
import { archiveRow, whatIfPage, type WhatIfPage } from "@/lib/formal-what-if/contracts";

const field = "min-h-11 w-full rounded border border-[var(--astral-hair)] bg-[var(--astral-void)] px-3";
const reasons = { operation: "采取的行动不同", state: "行动产生的变化不同", terminal: "一侧没有继续行动" };

export function WhatIf({ runId }: { runId: string }) {
  const path = "/api/sandbox/runs/" + encodeURIComponent(runId) + "/what-if";
  const [page, setPage] = useState<WhatIfPage | null>(null);
  const [key, setKey] = useState(""), [value, setValue] = useState(""), [confirmed, confirm] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [attempt, refresh] = useState(0);
  const pending = useRef<{ signature: string; id: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(path, {signal: controller.signal, cache: "no-store"}).then(async response => {
      if (!response.ok) throw new Error();
      const data = whatIfPage.parse(await response.json());
      if (!controller.signal.aborted) { setPage(data); setKey(data.options[0]?.key ?? ""); }
    }).catch(() => { if (!controller.signal.aborted) setError("暂时无法读取条件和比较记录。"); });
    return () => controller.abort();
  }, [path, attempt]);
  const option = page?.options.find(item => item.key === key);
  async function submit() {
    if (!option || !confirmed || busy) return;
    setBusy(true); setError("");
    const change = { variableKey: option.key, value: value.trim(), confirmedForSimulation: true };
    const signature = JSON.stringify(change);
    if (pending.current?.signature !== signature) pending.current = { signature, id: crypto.randomUUID() };
    try {
      const response = await fetch(path, { method: "POST", headers: {"content-type":"application/json"},
        body: JSON.stringify({ requestId: pending.current.id, change }) });
      if (!response.ok) {
        if (response.status === 422) { setError("这组条件无法完成比较，请检查新值或换一个条件。"); return; }
        throw new Error();
      }
      const experiment = archiveRow.parse((await response.json()).experiment);
      setPage(prior => prior && ({ ...prior, history: [experiment,...prior.history.filter(item => item.id !== experiment.id)] }));
      confirm(false); pending.current = null;
    } catch { setError("无法确认是否已保存。保留当前条件，再试一次即可取回同一次比较。"); }
    finally { setBusy(false); }
  }
  async function more() {
    if (!page) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(path + "?offset=" + page.history.length, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const next = whatIfPage.parse(await response.json());
      setPage({...page, history: [...page.history, ...next.history.filter(row => !page.history.some(item => item.id === row.id))], more: next.more});
    } catch { setError("暂时无法读取更多记录。"); } finally { setBusy(false); }
  }
  return <SurfaceCard className="space-y-4 p-5 sm:p-6">
    <h2 className="text-lg">如果只改变一个条件</h2>
    {!page && !error && <p role="status">正在读取本次推演的条件…</p>}
    {page && (option ? <form className="grid max-w-xl gap-3" onSubmit={event => { event.preventDefault(); void submit(); }}>
      <label>主路径中要比较的条件<select className={field} value={key} disabled={busy} onChange={e => {setKey(e.target.value); setValue(""); confirm(false);}}>
        {page.options.map(item => <option key={item.key} value={item.key}>{item.label} · {item.value}</option>)}
      </select></label>
      <label>假设条件变成<input className={field} maxLength={240} required disabled={busy} value={value} onChange={e => {setValue(e.target.value); confirm(false);}} /></label>
      <label className="flex gap-2"><input type="checkbox" disabled={busy} checked={confirmed} onChange={e => confirm(e.target.checked)} />这只是本次模拟的假设。我同意两边沿用原推演的规则和预算。</label>
      <Button type="submit" disabled={busy || !confirmed || !value.trim() || value.trim() === option.value}>{busy ? "处理中…" : "比较两种条件"}</Button>
    </form> : <p>这次推演没有可比较的已记录条件。可在现实档案里填写压力或外部变量，然后发起新推演。 <ButtonLink href="/app/reality-profile">打开现实档案</ButtonLink></p>)}
    {error && <p role="alert">{error} {!page && <button onClick={() => {setError(""); refresh(n => n + 1);}}>重新读取</button>}</p>}
    {page?.history.map(({id,created_at,summary}) => <article key={id} className="space-y-2 border-t border-[var(--astral-hair)] pt-4">
      <h3>{summary.label} · {summary.original} → {summary.alternative}</h3>
      <p className="text-sm">在 {summary.samples.length} 组模拟中，{summary.samples.filter(item => item.divergence).length} 组的后续行动或状态出现差异。</p>
      <details><summary>查看各组差异 · {new Date(created_at).toLocaleString("zh-CN")}</summary>
        <ol>{summary.samples.map((item,i) => <li key={i}>第 {i+1} 组，原条件下 {item.baselineEvents} 次行动，新条件下 {item.variantEvents} 次。{item.divergence ? "第 " + (item.divergence.tickIndex+1) + " 步开始，" + reasons[item.divergence.reason] + "。" : "后续过程一致。"}{item.divergence?.originalStep && <p>原条件：{item.divergence.originalStep}。新条件：{item.divergence.alternativeStep}。</p>}</li>)}</ol>
      </details>
    </article>)}
    {page?.more && <Button disabled={busy} onClick={() => void more()}>查看更早的比较</Button>}
  </SurfaceCard>;
}
