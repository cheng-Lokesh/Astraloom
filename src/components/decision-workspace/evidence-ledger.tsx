"use client";

import { useEffect, useRef, useState } from "react";

import { Button, ButtonLink, EpistemicSigil, MonolithCard, TextInput } from "@/components/ui-foundation";
import { evidenceLedger, evidenceStatus, evidenceStatusLabel, evidenceWrite, type EvidenceRow, type EvidenceStatus } from "@/lib/decision-workspace/evidence-contract";

type Ledger = { items: EvidenceRow[]; hasMore: boolean };
const failed = "暂时无法保存，已输入的内容仍保留。";
const stateFor = { unverified: "unknown", verified: "reality", debunked: "unknown" } as const;

export async function loadEvidenceLedger(runId: string, signal?: AbortSignal): Promise<Ledger | null> {
  try {
    const response = await fetch(`/api/workspace/evidence?run_id=${encodeURIComponent(runId)}`, { cache: "no-store", signal });
    const parsed = evidenceLedger.safeParse(await response.json().catch(() => null));
    return response.ok && parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

async function write(method: "POST" | "PATCH", body: unknown) {
  try {
    const response = await fetch("/api/workspace/evidence", {
      method, headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    });
    const parsed = evidenceWrite.safeParse(await response.json().catch(() => null));
    if (response.ok && parsed.success) return { ok: true as const, evidence: parsed.data.evidence };
    return { ok: false as const, conflict: response.status === 409 };
  } catch {
    return { ok: false as const, conflict: false };
  }
}

export function EvidenceLedger({ runId }: { runId: string }) {
  const [ledger, setLedger] = useState<Ledger | null | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const saveId = useRef<string>(null);
  const lock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    void loadEvidenceLedger(runId, controller.signal).then(value => {
      if (!controller.signal.aborted) setLedger(value);
    });
    return () => controller.abort();
  }, [attempt, runId]);

  function retry() {
    setLedger(undefined);
    setAttempt(value => value + 1);
  }

  async function add() {
    if (lock.current || !title.trim() || !content.trim()) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    const id = saveId.current ??= crypto.randomUUID();
    const result = await write("POST", { runId, id, title, content });
    lock.current = false;
    setBusy(false);
    if (!result.ok) {
      setMessage(result.conflict ? "已有同一请求对应的材料。重新加载后可核对。" : failed);
      return;
    }
    setTitle("");
    setContent("");
    saveId.current = null;
    setMessage("已保存。请在查证后更新核实状态。");
    setLedger(current => current ? { ...current, items: [result.evidence, ...current.items.filter(item => item.id !== id)] } : current);
  }

  async function revise(row: EvidenceRow, status: EvidenceStatus) {
    if (lock.current || row.status === status) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    const result = await write("PATCH", { runId, id: row.id, status, expectedRevision: row.revision });
    lock.current = false;
    setBusy(false);
    if (!result.ok) {
      setMessage(result.conflict ? "这条材料已有更新，已重新读取当前状态。" : failed);
      if (result.conflict) retry();
      return;
    }
    setLedger(current => current ? { ...current, items: current.items.map(item => item.id === row.id ? result.evidence : item) } : current);
    setMessage(status === "debunked" ? "已标为证伪。你可以复核资料后发起下一轮，原推演仍可回看。" : "已保存核实状态。");
  }

  return <MonolithCard innerClassName="space-y-5 p-5 sm:p-7">
    <div><h2 className="text-xl">新增与核实现实材料</h2>
      <p className="mt-1 text-sm text-[var(--astral-silver)]">记录来源和事实摘要。确认来源后标记核实状态，再选择哪些材料带入下一轮。</p>
    </div>
    {ledger === undefined ? <p role="status" className="text-sm">正在读取材料…</p> : null}
    {ledger === null ? <p className="flex flex-wrap items-center gap-2 text-sm">
      <span role="status">暂时无法读取新增材料。</span>
      <Button variant="horizon" onClick={retry}>重新加载材料</Button>
    </p> : null}
    {ledger ? <>
      <form onSubmit={event => { event.preventDefault(); void add(); }} className="space-y-3">
        <fieldset disabled={busy} className="space-y-3">
          <label className="block text-sm">材料名称
            <TextInput className="mt-1 block w-full" maxLength={120} required value={title} onChange={event => { setTitle(event.target.value); saveId.current = null; }} placeholder="例如，招聘方发来的书面确认" />
          </label>
          <label className="block text-sm">来源与摘要
            <textarea className="mf-input mt-1 block w-full p-3" rows={3} maxLength={1500} required value={content} onChange={event => { setContent(event.target.value); saveId.current = null; }} />
          </label>
        </fieldset>
        <Button type="submit" variant="eclipse" disabled={busy || !title.trim() || !content.trim()}>保存材料</Button>
      </form>
      {ledger.items.length ? <ul className="divide-y divide-[var(--astral-hair)] border-y border-[var(--astral-hair)]">
        {ledger.items.map(row => <li key={row.id} className="space-y-3 py-4 text-sm">
          <div className="flex flex-wrap items-center gap-2"><strong data-no-localize className="[overflow-wrap:anywhere]">{row.title}</strong><EpistemicSigil state={stateFor[row.status]}>{evidenceStatusLabel[row.status]}</EpistemicSigil></div>
          <p className="whitespace-pre-wrap text-[var(--astral-silver)] [overflow-wrap:anywhere]" data-no-localize>{row.content}</p>
          <label className="inline-flex flex-wrap items-center gap-2">核实状态
            <select disabled={busy} className="mf-input min-h-11 px-3" value={row.status} onChange={event => {
              const status = evidenceStatus.safeParse(event.target.value);
              if (status.success) void revise(row, status.data);
            }}>
              {Object.entries(evidenceStatusLabel).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </li>)}
      </ul> : <p className="text-sm text-[var(--astral-ash)]">还没有新增材料。</p>}
      {ledger.hasMore ? <p className="text-sm text-[var(--astral-ash)]">当前显示最近 100 条材料。</p> : null}
      {ledger.items.length ? <ButtonLink href={`/app/new/intake?evidence_run=${encodeURIComponent(runId)}`} variant="horizon">复核材料，准备下一轮</ButtonLink> : null}
    </> : null}
    {message ? <p className="text-sm text-[var(--astral-silver)]" role="status">{message}</p> : null}
  </MonolithCard>;
}
