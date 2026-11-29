"use client";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AstralDeductionButton,
  AstralHorizon,
  AstralMasterCard,
  AstralOpticalInput,
} from "@/components/astraloom/launch-controls";
import { ImportEvidence } from "@/components/decision-workspace/import-evidence";

export function NaturalIntakeClient({
  initialReality = "",
  initialQuestion = "",
  initialTimeWindow = "30_days",
  onBusyChange,
  evidenceRun,
  embedded = false,
}: {
  initialReality?: string;
  initialQuestion?: string;
  initialTimeWindow?: "30_days" | "90_days";
  onBusyChange?: (busy: boolean) => void;
  evidenceRun?: string;
  embedded?: boolean;
}) {
  const [reality, setReality] = useState(initialReality),
    [question, setQuestion] = useState(initialQuestion);
  const [horizon, setHorizon] = useState(initialTimeWindow),
    [allowProvider, setAllowProvider] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const pending = useRef(false),
    receipt = useRef<{ content: string; id: string } | null>(null);
  const router = useRouter();
  async function start(event: FormEvent) {
    event.preventDefault();
    if (pending.current) return;
    const input = {
      reality: reality.trim(),
      question: question.trim(),
      horizon: horizon === "30_days" ? 30 : 90,
      allowProvider,
      consent: true,
    };
    if (input.reality.length > 3000) {
      setError("上一次处境与回访合计超过 3000 字，请编辑后开始。");
      return;
    }
    const content = JSON.stringify(input);
    if (receipt.current?.content !== content)
      receipt.current = { content, id: crypto.randomUUID() };
    pending.current = true;
    setBusy(true);
    onBusyChange?.(true);
    setError("");
    try {
      const response = await fetch("/api/natural-runs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...input, requestId: receipt.current.id }),
      });
      const data = await response.json();
      if (!response.ok || typeof data.id !== "string")
        throw new Error(data.error || "推演暂时无法完成，请重试。");
      router.push("/app/simulation/natural/" + encodeURIComponent(data.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "连接中断，请重试。");
      pending.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  }
  const Container = embedded ? "section" : "main";
  return (
    <Container
      id={embedded ? undefined : "main-content"}
      className="mx-auto w-full max-w-3xl py-6"
    >
      <AstralMasterCard deducing={busy}>
        <h1 className="text-3xl [font-family:var(--ast-serif)]">
          从你的现实开始推演
        </h1>
        <form onSubmit={start} className="mt-6 space-y-5">
          <fieldset disabled={busy} className="space-y-5">
            <label className="block">
              现在的现实情况
              <textarea
                className="mf-input mt-2 block w-full p-3"
                value={reality}
                onChange={(e) => setReality(e.target.value)}
                required
                minLength={1}
                maxLength={3000}
                rows={5}
                placeholder="写下已经发生的事，以及你知道的条件。"
              />
            </label>
            {evidenceRun && (
              <ImportEvidence
                runId={evidenceRun}
                onImport={(text) => {
                  const next = [reality, text].filter(Boolean).join("\n");
                  if (next.length > 3000) return false;
                  setReality(next);
                  return true;
                }}
              />
            )}
            <AstralOpticalInput
              label="未来想看什么？"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              required
              minLength={1}
              maxLength={500}
            />
            <AstralHorizon value={horizon} onChange={setHorizon} />
            <details>
              <summary className="cursor-pointer">资料使用设置</summary>
              <p className="my-2 text-sm">
                已授权用于后续推演的命理资料，可以限制本人主动行动的节奏，以及遇到阻碍时扩大交流的时机。
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={allowProvider}
                  onChange={(e) => setAllowProvider(e.target.checked)}
                />{" "}
                允许用 DeepSeek
                整理这次材料、细化模拟互动，并检索需要核实的公开信息
              </label>
            </details>
            <p className="text-sm">
              点击开始，即同意将这次处境和推演保存到你的账户。
            </p>
            <AstralDeductionButton type="submit" deducing={busy}>
              {busy ? "正在推演可能的走向…" : "开始推演"}
            </AstralDeductionButton>
          </fieldset>
          {error && <p role="alert">{error}</p>}
        </form>
      </AstralMasterCard>
    </Container>
  );
}
