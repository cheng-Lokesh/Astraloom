"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createEmptyRealityProfileDraft, realityProfileDraftSchema, type RealityProfileDraft } from "@/lib/reality-profile/profile";
import { RealityProfileEditor } from "@/components/reality-profile/profile-editor";
import { DimensionNavigation, DimensionOverview, dimensionFields, profileDimensions, type ProfileEditorSection } from "@/components/reality-profile/dimension-overview";
import { Button } from "@/components/ui-foundation";

function contentSignature(profile: RealityProfileDraft) {
  return JSON.stringify({ ...profile, revision: 0 });
}

export function RealityProfileClient() {
  const [profile, setProfile] = useState<RealityProfileDraft>(() => createEmptyRealityProfileDraft());
  const [baseline, setBaseline] = useState<string | null>(null);
  const [selected, setSelected] = useState<ProfileEditorSection | null>(null);
  const [status, setStatus] = useState("读取已保存资料…");
  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savedForModelReview, setSavedForModelReview] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [latestProfile, setLatestProfile] = useState<RealityProfileDraft | null>(null);
  const [readingLatest, setReadingLatest] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<HTMLAnchorElement | null>(null);
  const leaveDialog = useRef<HTMLDialogElement>(null);
  const allowNavigation = useRef(false);
  const reviewAbort = useRef<AbortController | null>(null);
  const draftRef = useRef(profile);
  const editVersion = useRef(0);
  const savingRef = useRef(false);
  const mounted = useRef(false);
  const saveAbort = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousSection = useRef(selected);
  const dirty = baseline !== null && baseline !== contentSignature(profile);

  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    let active = true;
    void fetch("/api/reality-profile", { cache: "no-store", signal: controller.signal }).then(async response => {
      const body = await response.json().catch(() => null) as { profile?: unknown; error_code?: string } | null;
      if (!response.ok || !body || !("profile" in body)) throw new Error("unavailable");
      const loaded = body.profile === null ? createEmptyRealityProfileDraft() : realityProfileDraftSchema.parse(body.profile);
      if (!active) return;
      draftRef.current = loaded;
      setProfile(loaded);
      setBaseline(contentSignature(loaded));
      setStatus("逐项确认资料来源；未填写内容会保留为明确未知。");
      setReady(true);
      setLoadFailed(false);
    }).catch(() => {
      if (!active) return;
      setLoadFailed(true);
      setStatus("无法读取资料。请确认已登录并已提交正式 Seed 后重试。");
    });
    return () => {
      active = false;
      mounted.current = false;
      controller.abort();
      saveAbort.current?.abort();
      reviewAbort.current?.abort();
    };
  }, [loadAttempt]);

  useEffect(() => {
    if (previousSection.current !== selected) heading.current?.focus();
    previousSection.current = selected;
  }, [selected]);

  useEffect(() => {
    if (!dirty && !saving) return;
    const warn = (event: BeforeUnloadEvent) => { if (!allowNavigation.current) { event.preventDefault(); event.returnValue = ""; } };
    const guardLink = (event: MouseEvent) => {
      if (allowNavigation.current || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!anchor || anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self")) return;
      const target = new URL(anchor.href, window.location.href);
      if (target.origin !== window.location.origin || (target.pathname === window.location.pathname && target.search === window.location.search)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setPendingNavigation(anchor);
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", guardLink, true);
    return () => { window.removeEventListener("beforeunload", warn); document.removeEventListener("click", guardLink, true); };
  }, [dirty, saving]);

  useEffect(() => {
    if (pendingNavigation) leaveDialog.current?.showModal();
  }, [pendingNavigation]);

  const cancelLeave = () => { pendingNavigation?.focus(); setPendingNavigation(null); };

  const copyDraft = async () => {
    const current = draftRef.current;
    const text = profileDimensions.map(({ key, label }) => label + "\n" + dimensionFields(current, key).map(field => (field.classification === "unknown" ? "明确未知" : (field.classification === "fact" ? "事实：" : "假设：") + field.value + "；来源：" + field.evidenceSummary)).join("\n")).join("\n\n")
      + "\n\n结构化资源\n" + current.worldInputs.resources.map(item => `${item.label}（${item.classification === "fact" ? "事实" : "假设"}；${({ time: "时间", budget: "预算", position_availability: "岗位/机会名额", information: "信息" })[item.resourceType]}）：${item.available} ${item.unit}；最低${item.minimum}，最高${item.maximum}；每次受控行动变化量：${item.usePerTick === null ? "未填写" : item.usePerTick}；来源：${item.evidenceSummary}`).join("\n")
      + "\n时间限制\n" + current.worldInputs.constraints.map(item => `${item.label}（${item.classification === "fact" ? "事实" : "假设"}）：${item.rule.value}；约束资源：${current.worldInputs.resources.find(resource => resource.key === item.resourceKey)?.label ?? "未找到"}；来源：${item.evidenceSummary}`).join("\n");
    try { await navigator.clipboard.writeText(text); setStatus("当前修改已复制，请粘贴到你选择的位置保留；复制不代表服务器保存。"); }
    catch { setStatus("未能复制。当前输入仍保留，请先继续编辑或手动保留，再决定是否离开。"); }
  };

  const readLatest = async () => {
    if (readingLatest || savingRef.current) return;
    setReadingLatest(true);
    const controller = new AbortController();
    reviewAbort.current = controller;
    try {
      const response = await fetch("/api/reality-profile", { cache: "no-store", signal: controller.signal });
      const body = await response.json().catch(() => null) as { profile?: unknown } | null;
      const parsed = realityProfileDraftSchema.safeParse(body?.profile);
      if (!response.ok || !parsed.success) throw new Error("unavailable");
      if (!mounted.current) return;
      setLatestProfile(parsed.data);
      setStatus("已读取服务器版本供核对。当前修改没有被覆盖；可先复制保留，再决定是否加载已保存版本。");
    } catch { if (mounted.current) setStatus("无法读取最新版本；当前修改仍完整保留，可稍后重试。"); }
    finally { if (mounted.current) setReadingLatest(false); }
  };

  const changeProfile = (next: RealityProfileDraft) => {
    allowNavigation.current = false;
    editVersion.current += 1;
    draftRef.current = next;
    setProfile(next);
    setSavedForModelReview(false);
    setStatus(savingRef.current ? "正在保存提交时的资料；之后的新修改仍保留在当前表单。" : "有未保存修改。切换维度或返回总览会保留当前输入。");
  };

  const save = async () => {
    if (!ready || savingRef.current) return;
    setSavedForModelReview(false);
    const submitted = realityProfileDraftSchema.safeParse(draftRef.current);
    if (!submitted.success) {
      setStatus("请补全已标记为事实或假设的描述及安全证据摘要，并核对结构化资源的数值、单位和边界。当前输入已保留。");
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setStatus("正在安全保存…");
    const submittedVersion = editVersion.current;
    const controller = new AbortController();
    saveAbort.current = controller;
    try {
      const response = await fetch("/api/reality-profile", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(submitted.data), signal: controller.signal });
      const body = await response.json().catch(() => null) as { profile?: unknown; error_code?: string } | null;
      if (!mounted.current) return;
      const saved = realityProfileDraftSchema.safeParse(body?.profile);
      if (response.ok && saved.success) {
        setConflict(false);
        setLatestProfile(null);
        setBaseline(contentSignature(saved.data));
        if (editVersion.current === submittedVersion) {
          draftRef.current = saved.data;
          setProfile(saved.data);
          setSavedForModelReview(true);
          setStatus("已保存到当前正式链。事实、假设和未知分别保留，历史沙盘不会被覆盖。");
        } else {
          // Keep edits made during PUT; only advance the optimistic concurrency revision.
          const current = { ...draftRef.current, revision: saved.data.revision };
          draftRef.current = current;
          setProfile(current);
          setStatus("提交时的资料已保存；之后的新修改尚未保存，仍保留在当前表单。");
        }
        return;
      }
      const hasConflict = body?.error_code === "reality_profile_conflict" || response.status === 409;
      setConflict(hasConflict);
      setStatus(hasConflict
        ? "资料版本发生冲突。当前输入已保留；请先保留你的修改，再重新读取最新资料进行核对。"
        : "保存未完成；当前表单仍保留，可检查后重试。");
    } catch {
      if (mounted.current) setStatus("暂时无法确认保存结果；当前表单仍保留。请检查连接后重试，版本冲突时先核对最新资料。");
    } finally {
      savingRef.current = false;
      saveAbort.current = null;
      if (mounted.current) setSaving(false);
    }
  };

  const title = selected === "worldInputs" ? "结构化资源 · 数值与边界" : selected ? profileDimensions.find(item => item.key === selected)!.label + " · 资料与来源" : "我的数字生命";
  return <main id="main-content" className="mx-auto w-full min-w-0 max-w-6xl py-7 sm:py-10">
    <p className="text-xs tracking-wide text-[var(--text-secondary)]">ASTRALOOM / 当前正式链资料</p>
    <h1 ref={heading} tabIndex={-1} className="mt-4 text-2xl font-semibold text-[var(--text-primary)] outline-none sm:text-3xl">{title}</h1>
    <p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--text-secondary)]">14 个维度可以逐项检查与修订。事实、假设和明确未知分别保留；未知不是零，资料修订不覆盖历史沙盘。</p>
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <Button variant="accent" className="bg-[var(--signal-cyan)] text-[var(--bg-obsidian)]" disabled={!ready} loading={saving} loadingLabel="正在保存…" onClick={() => void save()}>保存当前正式链资料</Button>
      <span className="text-sm text-[var(--text-secondary)]">{ready ? dirty ? "有未保存修改" : "当前表单与已读取资料一致" : "资料尚未就绪"}</span>
    </div>
    <p role="status" aria-live="polite" className="mt-3 max-w-3xl text-sm leading-6 text-[var(--text-secondary)]">{status}</p>
    {loadFailed ? <Button variant="secondary" className="mt-3" onClick={() => { setLoadFailed(false); setStatus("重新读取已保存资料…"); setLoadAttempt(value => value + 1); }}>重新读取资料</Button> : null}
    {conflict ? <section aria-label="资料版本冲突核对" className="mt-5 space-y-4 rounded-lg border border-[var(--evidence-gold)] bg-[var(--panel-glass)] p-4">
      <h2 className="font-semibold text-[var(--text-primary)]">先保留修改，再核对最新资料</h2>
      <div className="flex flex-wrap gap-3"><Button variant="secondary" onClick={() => void copyDraft()}>复制当前修改</Button><Button variant="secondary" loading={readingLatest} loadingLabel="读取中…" disabled={saving} onClick={() => void readLatest()}>核对已保存版本</Button></div>
      {latestProfile ? <>
        <p className="text-sm leading-6 text-[var(--text-secondary)]">下列是资料描述的差异。尚未替换当前输入；结构化资源也会随已保存版本一起加载。</p>
        <ul className="space-y-3">{profileDimensions.filter(({ key }) => JSON.stringify(dimensionFields(profile, key)) !== JSON.stringify(dimensionFields(latestProfile, key))).map(({ key, label }) => <li key={key} className="grid min-w-0 gap-2 border-t border-[var(--mf-border)] pt-3 text-sm md:grid-cols-2"><p className="break-words text-[var(--text-primary)]">当前修改 · {label}：{dimensionFields(profile, key).map(field => field.classification === "unknown" ? "明确未知" : field.value).join("；")}</p><p className="break-words text-[var(--text-secondary)]">已保存版本 · {label}：{dimensionFields(latestProfile, key).map(field => field.classification === "unknown" ? "明确未知" : field.value).join("；")}</p></li>)}</ul>
        <div className="flex flex-wrap gap-3"><Button variant="secondary" onClick={() => { setLatestProfile(null); setStatus("继续保留当前修改。版本冲突尚未解决，未覆盖服务器资料。"); }}>取消加载，保留修改</Button><Button variant="warning" disabled={saving} onClick={() => {
          editVersion.current += 1;
          draftRef.current = latestProfile;
          setProfile(latestProfile);
          setBaseline(contentSignature(latestProfile));
          setLatestProfile(null);
          setConflict(false);
          setSavedForModelReview(false);
          setStatus("已按你的选择加载已保存版本，原未保存修改已放弃。可以重新编辑并保存。");
        }}>放弃当前修改，加载已保存版本</Button></div>
      </> : null}
    </section> : null}
    {selected === null ? <DimensionOverview profile={profile} ready={ready} onSelect={setSelected} /> : <div className="mt-6 grid min-w-0 gap-5 lg:grid-cols-[200px_minmax(0,1fr)]">
      <DimensionNavigation selected={selected} onSelect={setSelected} onBack={() => setSelected(null)} />
      <section className="min-w-0 rounded-lg bg-[var(--panel-glass)] p-4 sm:p-6" aria-label="当前维度编辑器">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">这一项你知道什么？</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">只记录你能复核的资料与来源。选择“明确未知”会清空本项描述，不会补成 0 或推断他人的想法。</p>
        <RealityProfileEditor profile={profile} dimension={selected} disabled={!ready} onChange={changeProfile} />
        <div className="mt-6 flex flex-wrap gap-3"><Button variant="accent" className="bg-[var(--signal-cyan)] text-[var(--bg-obsidian)]" disabled={!ready} loading={saving} loadingLabel="正在保存…" onClick={() => void save()}>保存当前修改</Button><Button variant="secondary" onClick={() => setSelected(null)}>返回完整档案</Button></div>
        <p className="mt-3 text-xs leading-6 text-[var(--text-secondary)]">保存会提交当前档案中的全部修改。返回总览或切换维度不会丢失未保存输入。</p>
      </section>
    </div>}
    {savedForModelReview ? <div className="mt-6 space-y-3 border-t border-[var(--mf-border)] pt-5"><p className="max-w-prose text-sm leading-6 text-[var(--text-secondary)]">现实资料已保存。可继续核对行动模型；符合条件时能延续已有规则，人物或关系变化时需重新配置。</p><Link href="/app/start?model_draft=current" className="inline-flex min-h-11 items-center rounded border border-[var(--mf-border)] px-4 py-3 text-sm font-semibold text-[var(--text-primary)] active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--signal-cyan)]">核对并继续调整行动模型</Link></div> : null}
    {pendingNavigation ? <dialog ref={leaveDialog} aria-labelledby="profile-leave-title" onCancel={cancelLeave} className="m-auto w-[calc(100%-2rem)] max-w-md space-y-4 rounded-lg border border-[var(--mf-border)] bg-[var(--bg-deep-navy)] p-6 text-[var(--text-primary)] backdrop:bg-black/70">
      <h2 id="profile-leave-title" className="text-lg font-semibold">还有未保存的修改</h2>
      <p className="text-sm leading-6 text-[var(--text-secondary)]">留在本页会保留输入。离开会放弃尚未保存的修改；保存请求未完成时，请先等待结果。</p>
      <p aria-live="polite" className="text-sm leading-6 text-[var(--text-secondary)]">{status}</p>
      <div className="flex flex-wrap gap-3"><Button variant="primary" onClick={cancelLeave}>留在本页，保留修改</Button><Button variant="secondary" onClick={() => void copyDraft()}>复制当前修改</Button><Button variant="warning" disabled={saving} onClick={() => { const anchor = pendingNavigation; allowNavigation.current = true; setPendingNavigation(null); anchor.click(); }}>放弃修改并离开</Button></div>
    </dialog> : null}
  </main>;
}
