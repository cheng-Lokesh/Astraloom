"use client";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function Feedback({
  id,
  events,
}: {
  id: string;
  events: { value: string; label: string }[];
}) {
  const router = useRouter(),
    receipt = useRef<{ key: string; id: string } | null>(null);
  const [target, setTarget] = useState(events[0]?.value ?? ""),
    [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy || !note.trim()) return;
    const [lane, eventNumber] = target.split("/").map(Number);
    const key = JSON.stringify([target, note.trim()]);
    if (receipt.current?.key !== key)
      receipt.current = { key, id: crypto.randomUUID() };
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        "/api/natural-runs/" + id + "/observations",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            requestId: receipt.current.id,
            lane,
            eventNumber,
            note: note.trim(),
          }),
        },
      );
      if (!response.ok) throw new Error();
      setNote("");
      receipt.current = null;
      setMessage("已保存这条现实进展。");
      router.refresh();
    } catch {
      setMessage("暂时无法保存，请重试。");
    } finally {
      setBusy(false);
    }
  }
  if (!events.length) return null;
  return (
    <details>
      <summary>记录后来实际发生的事</summary>
      <form onSubmit={save} className="my-3 space-y-3">
        <label className="block">
          对应的模拟事件
          <select
            className="mf-input block w-full"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          >
            {events.map((e) => (
              <option key={e.value} value={e.value}>
                {e.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          现实进展
          <textarea
            required
            maxLength={1000}
            className="mf-input block w-full"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <button type="submit" disabled={busy}>
          {busy ? "保存中…" : "保存回访"}
        </button>
        <p role="status">{message}</p>
      </form>
    </details>
  );
}
