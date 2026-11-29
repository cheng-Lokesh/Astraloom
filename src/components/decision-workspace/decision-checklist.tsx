"use client";

import { useState } from "react";
import { z } from "zod";

import { Button, SurfaceCard, TextInput } from "@/components/ui-foundation";
import { useProductWorkspace } from "@/lib/product-workspace/store";

const checklistSchema = z.array(z.object({
  id: z.string().uuid(),
  text: z.string().trim().min(1).max(180),
  done: z.boolean(),
}).strict()).max(25);

const scripts = {
  稳健: "我想把这件事的可选方案和时间点确认清楚。方便的话，我们能否先对齐各自的顾虑，再约个时间确认下一步？",
  坚定: "我需要在答复前确认具体条件、负责人和时间。如果暂时无法确定，请告诉我什么时候能收到确认，我会根据届时掌握的信息作决定。",
  委婉: "我想听听你对这件事的考虑，也分享一下我这边还没想清楚的地方。我们能否先找一个双方都可以接受的小步骤？",
};
type Tone = keyof typeof scripts;
function parse(items: unknown) {
  const parsed = checklistSchema.safeParse(items);
  return parsed.success ? parsed.data : [];
}

export function DecisionChecklist({ runId }: { runId: string }) {
  const { checklists, changeChecklist } = useProductWorkspace();
  const entries = parse(checklists[runId]);
  const [item, setItem] = useState("");
  const [tone, setTone] = useState<Tone>("稳健");
  const [notice, setNotice] = useState("");

  function update(callback: (previous: typeof entries) => typeof entries) {
    try {
      changeChecklist(runId, current => checklistSchema.parse(callback(parse(current))));
      setNotice("");
      return true;
    } catch {
      setNotice("这台设备暂时无法保存清单。");
      return false;
    }
  }

  return <div className="grid gap-4 lg:grid-cols-2">
    <SurfaceCard className="min-w-0 space-y-4 p-5">
      <h2 className="text-xl">准备沟通</h2>
      <p className="text-sm text-[var(--astral-silver)]">选一个语气，再按实际情况修改话术。</p>
      <div className="flex flex-wrap gap-2" aria-label="沟通语气">
        {(Object.keys(scripts) as Tone[]).map(value => <Button key={value} type="button" variant={tone === value ? "eclipse" : "horizon"} aria-pressed={tone === value} onClick={() => { setTone(value); setNotice(""); }}>{value}</Button>)}
      </div>
      <blockquote className="border-l border-[var(--astral-gold-line)] pl-4 text-sm text-[var(--astral-silver)]">{scripts[tone]}</blockquote>
      <Button type="button" variant="reticle" onClick={async () => {
        try { await navigator.clipboard.writeText(scripts[tone]); setNotice("话术已复制。"); }
        catch { setNotice("复制失败，可以选中文字手动复制。"); }
      }}>复制话术</Button>
    </SurfaceCard>
    <SurfaceCard className="min-w-0 space-y-4 p-5">
      <div><h2 className="text-xl">行动清单</h2><p className="text-sm text-[var(--astral-ash)]">仅保存在这台设备的浏览器里。</p></div>
      {entries.length ? <ul className="divide-y divide-[var(--astral-hair)]">{entries.map(entry => <li key={entry.id} className="flex items-center gap-2">
        <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 [overflow-wrap:anywhere]">
          <input className="size-4 shrink-0 accent-[var(--astral-gold)]" type="checkbox" checked={entry.done} onChange={event => update(previous => previous.map(value => value.id === entry.id ? { ...value, done: event.target.checked } : value))} />
          <span className={entry.done ? "text-[var(--astral-ash)] line-through" : undefined}>{entry.text}</span>
        </label>
        <Button type="button" variant="ghost" className="!w-auto shrink-0" aria-label={`移除 ${entry.text}`} onClick={() => update(previous => previous.filter(value => value.id !== entry.id))}>移除</Button>
      </li>)}</ul> : <p className="text-sm text-[var(--astral-ash)]">还没有添加行动。</p>}
      <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
        event.preventDefault();
        const text = item.trim();
        if (text && entries.length < 25 && update(previous => [...previous, { id: crypto.randomUUID(), text, done: false }])) setItem("");
      }}>
        <label className="min-w-0 flex-[1_1_12rem] text-sm">
          下一项行动
          <TextInput className="mt-1" value={item} maxLength={180} onChange={event => setItem(event.target.value)} />
        </label>
        <Button type="submit" variant="horizon" disabled={!item.trim() || entries.length >= 25}>添加</Button>
      </form>
    </SurfaceCard>
    {notice ? <p role="status" className="text-sm text-[var(--astral-silver)]">{notice}</p> : null}
  </div>;
}
