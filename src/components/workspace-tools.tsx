"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useLanguage } from "@/components/language-provider";
import { Button, ButtonLink, TextInput } from "@/components/ui-foundation";
import { createFormalSandboxClient, type FormalSandboxResultProjection } from "@/lib/formal-sandbox/client";
import { useProductWorkspace } from "@/lib/product-workspace/store";
import styles from "./workspace-shell.module.css";

type Tool = "search" | "decision" | "share" | "export" | "followup" | "help";
type Destination = { label: string; href: string };
type HistoryRun = { id: string; completed_at?: string | null; time_horizon?: "30_days" | "90_days" };
type Followup = { key: string; label: string; deadline: string };
type RunLoad = { ready: false } | { ready: true; runs: HistoryRun[] } | { ready: true; error: string };

function localDate(value: string | null | undefined, zh: boolean) {
  if (!value || !Number.isFinite(Date.parse(value))) return zh ? "日期未记录" : "Date unavailable";
  return new Intl.DateTimeFormat(zh ? "zh-CN" : "en", {
    timeZone: "Asia/Shanghai", dateStyle: "medium", timeStyle: "short",
  }).format(new Date(value));
}

function makeBrief(projection: FormalSandboxResultProjection, zh: boolean) {
  const escape = (text: string) => text.replace(/[\r\n]+/g, " ").replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c] ?? c);
  const steps = new Map(projection.steps.map((step) => [step.key, step]));
  const facts = projection.facts.map(({ statement }) => `- ${escape(statement)}`);
  const assumptions = projection.assumptions.map(({ statement }) => `- ${escape(statement)}`);
  const claims = projection.claims.map(({ statement, uncertainty, supportingStepKeys }) => {
    const supports = supportingStepKeys.flatMap((key) => {
      const step = steps.get(key);
      return step ? [escape(step.label)] : [];
    }).join(zh ? "；" : "; ");
    return `- ${escape(statement)}\n  - ${escape(uncertainty)}\n  - ${zh ? "模拟依据" : "Recorded simulation evidence"}: ${supports}`;
  });
  return [
    zh ? "# Astraloom 推演简报" : "# Astraloom simulation brief",
    zh ? "## 本次记录的现实资料" : "## Recorded realities", ...facts,
    zh ? "## 条件假设" : "## Assumptions", ...assumptions,
    zh ? "## 条件结论及依据" : "## Conditional claims and evidence", ...claims,
  ].join("\n");
}

export function WorkspaceTools({ destinations }: { destinations: Destination[] }) {
  const zh = useLanguage().locale === "zh";
  const { runId, pinnedRuns } = useProductWorkspace();
  const modal = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLDivElement>(null);
  const headingId = useId();
  const [tool, setTool] = useState<Tool | null>(null);
  const [query, setQuery] = useState("");
  const [load, setLoad] = useState<RunLoad>({ ready: false });
  const [searchResult, setSearchResult] = useState<{ runId: string; projection: FormalSandboxResultProjection }>();
  const [followups, setFollowups] = useState<{ runId: string; items: Followup[]; error?: boolean }>();
  const [ttl, setTtl] = useState<"24h" | "7d">("7d");
  const [share, setShare] = useState<{ href: string; expiresAt: string }>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController>(null);

  function open(next: Tool) {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setTool(next);
    setNotice("");
    setQuery("");
    setShare(undefined);
    if (next === "decision") setLoad({ ready: false });
    if (next === "followup") setFollowups(undefined);
    if (!modal.current?.open) modal.current?.showModal();
  }
  function close() {
    modal.current?.close();
  }
  function clear() {
    request.current?.abort();
    request.current = null;
    setTool(null);
    setBusy(false);
  }
  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (modal.current?.open) modal.current.close();
        else open("search");
      }
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, []);

  useEffect(() => {
    if (tool !== "decision") return;
    const controller = new AbortController();
    const client = createFormalSandboxClient((input, init) => fetch(input, { ...init, signal: controller.signal }));
    const failed = (error: string) => { if (!controller.signal.aborted) setLoad({ ready: true, error }); };
    void client.history(12).then((result) => {
      if (!result.ok) {
        failed(result.status === 401 ? (zh ? "请登录后查看推演。" : "Sign in to open your simulations.")
          : (zh ? "暂时无法读取推演记录。" : "Your simulations are temporarily unavailable."));
      } else if (!controller.signal.aborted) {
        setLoad({ ready: true, runs: result.data.items });
      }
    }).catch(() => failed(zh ? "暂时无法读取推演记录。" : "Your simulations are temporarily unavailable."));
    return () => controller.abort();
  }, [tool, zh]);
  useEffect(() => {
    if (tool === "search") searchInput.current?.querySelector("input")?.focus();
  }, [tool]);

  useEffect(() => {
    if (tool !== "search" || !runId) return;
    const controller = new AbortController();
    const client = createFormalSandboxClient((input, init) => fetch(input, { ...init, signal: controller.signal }));
    void client.result(runId).then((result) => {
      if (result.ok && !controller.signal.aborted) setSearchResult({ runId, projection: result.data.projection });
    }).catch(() => {});
    return () => controller.abort();
  }, [tool, runId]);

  useEffect(() => {
    if (tool !== "followup" || !runId) return;
    const controller = new AbortController();
    const client = createFormalSandboxClient((input, init) => fetch(input, { ...init, signal: controller.signal }));
    const failed = () => { if (!controller.signal.aborted) setFollowups({ runId, items: [], error: true }); };
    void client.outcomes(runId).then((result) => {
      if (controller.signal.aborted) return;
      if (!result.ok) { failed(); return; }
      const { history, watchpoints } = result.data.outcomes;
      const observed = new Set(history.map((item) => item.targetKey));
      const items = (watchpoints?.items ?? []).filter((item) => !observed.has(item.targetKey))
        .map((item) => ({ key: item.key, label: item.label, deadline: item.observationWindow.horizonEnd }));
      setFollowups({ runId, items });
    }).catch(failed);
    return () => controller.abort();
  }, [tool, runId]);

  useEffect(() => () => request.current?.abort(), []);

  async function exportBrief() {
    if (!runId || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setNotice("");
    try {
      const client = createFormalSandboxClient((input, init) => fetch(input, { ...init, signal: controller.signal }));
      const result = await client.result(runId);
      if (!result.ok) throw new Error();
      const url = URL.createObjectURL(new Blob([makeBrief(result.data.projection, zh)], { type: "text/markdown;charset=utf-8" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "astraloom-decision-brief.md";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(zh ? "已下载推演简报。" : "The simulation brief was downloaded.");
    } catch {
      if (!controller.signal.aborted) setNotice(zh ? "未能读取当前推演，暂时无法导出。" : "Unable to read the selected simulation.");
    } finally {
      if (request.current === controller) { request.current = null; setBusy(false); }
    }
  }

  async function createShare() {
    if (!runId || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setShare(undefined);
    setNotice("");
    try {
      const response = await fetch("/api/workspace/share", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ runId, ttl }), signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok || !data.ok || typeof data.sharePath !== "string" || !data.sharePath.startsWith("/app/preview/fork?share=")
        || typeof data.expiresAt !== "string" || !Number.isFinite(Date.parse(data.expiresAt))) throw new Error();
      const url = new URL(data.sharePath, window.location.origin);
      if (url.origin !== window.location.origin) throw new Error();
      setShare({ href: url.href, expiresAt: data.expiresAt });
    } catch {
      if (!controller.signal.aborted) setNotice(zh ? "暂时无法生成分享链接，请稍后重试。" : "The share link is temporarily unavailable.");
    } finally {
      if (request.current === controller) { request.current = null; setBusy(false); }
    }
  }

  const labels: Record<Tool, string> = zh ?
    { decision: "推演", search: "搜索", share: "分享", export: "导出", followup: "回访", help: "帮助" } :
    { decision: "Runs", search: "Search", share: "Share", export: "Export", followup: "Review", help: "Help" };
  const keyword = query.trim().toLowerCase();
  const matches = (value: string) => value.toLowerCase().includes(keyword);
  const matching = destinations.filter(({ label }) => matches(label));
  const activeSearch = keyword && runId && searchResult?.runId === runId ? searchResult.projection : null;
  const matchingPeople = activeSearch?.participants.filter(({ label }) => matches(label)).slice(0, 4) ?? [];
  const matchingFacts = activeSearch?.facts.filter(({ statement }) => matches(statement)).slice(0, 4) ?? [];
  const pinned = new Set(pinnedRuns);
  const recent = load.ready && "runs" in load
    ? load.runs.toSorted((left, right) => Number(pinned.has(right.id)) - Number(pinned.has(left.id)))
    : [];

  const resultHref = (id: string) => `/app/simulation/result?run_id=${encodeURIComponent(id)}`;

  return <div className={styles.tools}>
    {(Object.keys(labels) as Tool[]).map((item) => <button type="button" key={item} onClick={() => open(item)}
      aria-label={labels[item]} title={item === "search" ? "⌘K / Ctrl+K" : labels[item]}>
      {labels[item]}{item === "search" && <kbd className={styles.hotkey}>⌘K</kbd>}
    </button>)}
    <dialog ref={modal} onClose={clear} aria-labelledby={headingId} className={styles.dialog}>
      <header>
        <h2 id={headingId}>{tool ? labels[tool] : ""}</h2>
        <button type="button" aria-label={zh ? "关闭" : "Close"} onClick={close}>×</button>
      </header>
      <div className={styles.dialogBody}>
        {tool === "search" && <>
          <div ref={searchInput}><TextInput aria-label={zh ? "搜索工作区" : "Search workspace"} placeholder={zh ? "搜索入口、当前人物或现实资料…" : "Find a workspace destination…"}
            value={query} onChange={(event) => setQuery(event.target.value)} /></div>
          <nav aria-label={zh ? "快捷入口" : "Quick destinations"}>
            {matching.map(({ label, href }) => <Link href={href} key={href} onClick={close}>{label}</Link>)}
          </nav>
          {runId && matchingPeople.length > 0 && <nav aria-label={zh ? "当前推演的人物" : "People in this simulation"}>
            {matchingPeople.map((person) => <Link key={person.key} href={`/app/agents?run_id=${encodeURIComponent(runId)}`} onClick={close}>
              <small>{zh ? "人物" : "Person"} · </small>{person.label}
            </Link>)}
          </nav>}
          {runId && matchingFacts.length > 0 && <nav aria-label={zh ? "当前推演的现实资料" : "Evidence in this simulation"}>
            {matchingFacts.map((fact) => <Link key={fact.key} href={`/app/evidence?run_id=${encodeURIComponent(runId)}`} onClick={close}>
              <small>{zh ? "现实资料" : "Evidence"} · </small>{fact.statement}
            </Link>)}
          </nav>}
          {!matching.length && !matchingPeople.length && !matchingFacts.length && <p>{zh ? "没有匹配的工作区内容。" : "No matching workspace content."}</p>}
        </>}
        {tool === "decision" && <>
          {!load.ready ? <p role="status">{zh ? "正在读取最近推演…" : "Loading recent simulations…"}</p>
            : "error" in load ? <p role="status">{load.error}</p>
              : recent.length ? <nav aria-label={zh ? "最近的推演" : "Recent simulations"}>
                {recent.map((run) => <Link href={resultHref(run.id)} key={run.id} onClick={close} aria-current={runId === run.id ? "true" : undefined}>
                  {pinned.has(run.id) && <small className="mr-2 text-[var(--astral-gold)]">{zh ? "已置顶" : "Pinned"}</small>}
                  {localDate(run.completed_at, zh)}{run.time_horizon ? ` · ${run.time_horizon === "30_days" ? "30" : "90"} ${zh ? "天" : "days"}` : ""}
                </Link>)}
              </nav> : <p>{zh ? "你还没有完成的推演。" : "You have no completed simulations yet."}</p>}
          <ButtonLink href="/app/archive" variant="horizon" onClick={close}>{zh ? "打开推演档案" : "Open simulation archive"}</ButtonLink>
        </>}
        {(tool === "share" || tool === "export") && !runId && <p>{zh ? "请先从推演档案打开一条完成记录。" : "Open a completed simulation from the archive first."}</p>}
        {tool === "share" && runId && <>
          <p>{zh ? "生成限期的只读摘要链接。链接只展示推演周期和统计，隐藏姓名、原始资料与结论正文。" : "Create an expiring link to counts and duration only. Names, source text and claim text are omitted."}</p>
          <label>{zh ? "有效期" : "Expiration"} <select disabled={busy} value={ttl} onChange={(event) => {
            setTtl(event.target.value === "24h" ? "24h" : "7d");
            setShare(undefined);
          }}><option value="24h">{zh ? "24 小时" : "24 hours"}</option><option value="7d">{zh ? "7 天" : "7 days"}</option></select></label>
          <Button type="button" variant="eclipse" loading={busy} onClick={() => void createShare()}>{zh ? "生成分享链接" : "Create share link"}</Button>
          {share && <>
            <p>{zh ? "到期时间" : "Expires"} · {localDate(share.expiresAt, zh)}</p>
            <TextInput aria-label={zh ? "只读分享链接" : "Read-only share link"} value={share.href} readOnly />
            <Button type="button" variant="horizon" onClick={() => void navigator.clipboard.writeText(share.href)
              .then(() => setNotice(zh ? "链接已复制。" : "Link copied."))
              .catch(() => setNotice(zh ? "请选中链接手动复制。" : "Select and copy the link manually."))}>{zh ? "复制链接" : "Copy link"}</Button>
          </>}
        </>}
        {tool === "export" && runId && <>
          <p>{zh ? "简报包含当前推演的现实资料、条件假设，以及可回查的结论依据。" : "The brief includes recorded realities, assumptions, conditional claims and their supporting events."}</p>
          <Button type="button" variant="eclipse" loading={busy} onClick={() => void exportBrief()}>{zh ? "下载 Markdown 简报" : "Download Markdown brief"}</Button>
        </>}
        {tool === "followup" && <>
          {!runId ? <p>{zh ? "打开一条已完成的推演，即可查看它的回访事项。" : "Open a completed simulation to view its follow-up items."}</p>
            : followups?.runId !== runId ? <p role="status">{zh ? "正在读取回访事项…" : "Loading follow-ups…"}</p>
              : followups.error ? <p role="status">{zh ? "暂时无法读取回访事项。" : "Follow-ups are temporarily unavailable."}</p>
                : followups.items.length ? <nav aria-label={zh ? "待回访事项" : "Open follow-ups"}>
                  {followups.items.map((item) => <Link key={item.key} href={`${resultHref(runId)}#run-outcome-observations`} onClick={close}>
                    {item.label}<small className="mt-1 block">{localDate(item.deadline, zh)}</small>
                  </Link>)}
                </nav> : <p>{zh ? "当前推演没有待回访事项。" : "No follow-ups are due for this simulation."}</p>}
        </>}
        {tool === "help" && <>
          <p>{zh ? "从决策总控台提交当前处境，完成后按事件回放，再带着新信息回来复盘。" : "Describe a decision, replay the recorded events, then return to review what actually happened."}</p>
          <ButtonLink href="/app/simulation/running?demo=1" variant="horizon" onClick={close}>{zh ? "体验星图示例" : "Open example star map"}</ButtonLink>
          <ButtonLink href="/app/support" variant="horizon" onClick={close}>{zh ? "查看支持" : "Get support"}</ButtonLink>
        </>}
        {notice && <p role="status">{notice}</p>}
      </div>
    </dialog>
  </div>;
}
