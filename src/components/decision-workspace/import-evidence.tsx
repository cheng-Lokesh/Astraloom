"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui-foundation";
import type { EvidenceRow } from "@/lib/decision-workspace/evidence-contract";
import { loadEvidenceLedger } from "./evidence-ledger";

export function ImportEvidence({ runId, onImport }: { runId: string; onImport: (text: string) => boolean }) {
  const [items, setItems] = useState<EvidenceRow[] | null | undefined>(undefined);
  const [chosen, setChosen] = useState<string[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void loadEvidenceLedger(runId, controller.signal).then(ledger => {
      if (!controller.signal.aborted) setItems(ledger ? ledger.items.filter(item => item.status === "verified") : null);
    });
    return () => controller.abort();
  }, [runId]);

  if (!items?.length) return <p className="text-sm text-[var(--astral-ash)]" role="status">{
    items === undefined ? "正在读取可带入本轮的材料…" : items === null ? "暂时无法读取上一轮新增材料。"
      : "没有已核实的新材料。你可以直接写下自己确认的现实进展。"
  }</p>;

  return <fieldset className="space-y-3 border border-[var(--astral-hair)] p-3">
    <legend className="px-2 text-sm text-[var(--astral-silver)]">加入已核实的现实材料</legend>
    {items.map(item => <label key={item.id} className="flex min-h-11 items-center gap-2 px-1 text-sm">
      <input type="checkbox" className="size-4 shrink-0 accent-[var(--astral-gold)]" checked={chosen.includes(item.id)} onChange={event => {
        const checked = event.target.checked;
        setChosen(current => checked ? [...current, item.id] : current.filter(id => id !== item.id));
      }} />
      <span className="min-w-0 [overflow-wrap:anywhere]" data-no-localize>{item.title}</span>
    </label>)}
    <Button variant="horizon" disabled={!chosen.length} onClick={() => {
      const selected = items.filter(item => chosen.includes(item.id));
      const text = selected.map(item => `${item.title}：${item.content}`).join("\n");
      const accepted = onImport(text);
      setNotice(accepted ? "已加入下方背景，可以修改。" : "材料超出背景长度，请减少选择或先精简已有描述。");
      if (accepted) setChosen([]);
    }}>加入背景描述</Button>
    {notice ? <p role="status" className="text-sm text-[var(--astral-silver)]">{notice}</p> : null}
  </fieldset>;
}
