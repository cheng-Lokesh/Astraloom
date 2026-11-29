"use client";

import { useState } from "react";

import { AppShell } from "@/components/app-shell";
import { AstralEscapement } from "@/components/astraloom/launch-controls";
import {
  type ChineseFontPreference,
  type LatinFontPreference,
  useLanguage,
} from "@/components/language-provider";
import { StatusPill } from "@/components/status-pill";
import { Button, ButtonLink, MonolithCard, SurfaceCard } from "@/components/ui-foundation";
import { languageOptions } from "@/lib/i18n";
import { getRepositories } from "@/lib/repositories/repository-provider";
import { clearLocalSupportDrafts } from "@/lib/support/support-drafts";
import { useProductWorkspace } from "@/lib/product-workspace/store";
import { EvidenceDrawerShell } from "@/components/formal-sandbox/evidence-detail-drawer";

const copy = {
  en: {
    title: "Preferences, subscription & privacy",
    intro:
      "Choose how you explore the simulation and manage the data stored in this browser.",
    openArchive: "Open archive",
    languageTitle: "Language and region",
    languageBody:
      "This local setting changes page preference only. It does not call a translation service.",
    privacyTitle: "Privacy and local data",
    privacyItems: [
      "Local drafts are stored in this browser.",
      "Support drafts are local unless submitted as a local ticket.",
      "To erase your account and its history, use permanent account deletion below.",
    ],
    clearDrafts: "Clear browser-local drafts",
    support: "Open support",
    localOnly: "Browser-local only",
    clearTitle: "Clear local Astraloom drafts?",
    clearBody:
      "Clears the selected legacy case and its people, models, relations, simulations, reports, feedback and safety review, plus legacy billing drafts and local support drafts. Other legacy cases, saved local issue records, unlock demonstrations, display preferences and account data remain outside this scope.",
    typeClear: "Type CLEAR LOCAL DATA",
    clearLocal: "Clear local drafts",
    keepData: "Keep data",
    typeMessage: "Type CLEAR LOCAL DATA to clear browser-local drafts.",
    clearMessage:
      "Browser-local Astraloom drafts were cleared. No production deletion was executed.",
  },
  zh: {
    title: "偏好、订阅与隐私",
    intro:
      "调整推演显示方式，管理费用、隐私与当前浏览器内的资料。",
    openArchive: "打开归档",
    languageTitle: "语言与地区",
    languageBody: "这个本地设置只改变页面语言偏好，不会调用翻译服务。",
    privacyTitle: "隐私与本地数据",
    privacyItems: [
      "本地草稿保存在当前浏览器中。",
      "支持请求草稿在提交为本地工单前只保存在本地。",
      "如需删除账号和沙盘记录，请使用下方的永久删除功能。",
    ],
    clearDrafts: "清除浏览器本地草稿",
    support: "打开支持",
    localOnly: "仅浏览器本地",
    clearTitle: "清除本地 Astraloom 草稿？",
    clearBody:
      "这会清理当前选中旧版案例及其人物、分身、关系、模拟、报告、反馈与安全复核，还有旧版账单草稿和本地支持草稿。其他旧版案例、已另存的本地问题记录、解锁演示记录、语言字体偏好和正式账户资料不在此范围内。",
    typeClear: "输入 CLEAR LOCAL DATA",
    clearLocal: "清除本地草稿",
    keepData: "保留数据",
    typeMessage: "请输入 CLEAR LOCAL DATA 以清除浏览器本地草稿。",
    clearMessage: "浏览器本地 Astraloom 草稿已清除。没有执行生产删除。",
  },
} as const;

const latinFontOptions: Array<{
  value: LatinFontPreference;
  en: string;
  zh: string;
  sample: string;
}> = [
  { value: "modern", en: "Modern", zh: "现代", sample: "Decision rhythm" },
  { value: "system", en: "System", zh: "系统", sample: "Evidence replay" },
  { value: "serif", en: "Serif", zh: "衬线", sample: "Climate notes" },
];

const chineseFontOptions: Array<{
  value: ChineseFontPreference;
  en: string;
  zh: string;
  sample: string;
}> = [
  { value: "system", en: "System Chinese", zh: "系统中文", sample: "动态沙盘推演" },
  { value: "hei", en: "Hei / UI", zh: "黑体界面", sample: "证据链与关系压力" },
  { value: "song", en: "Song / Reading", zh: "宋体阅读", sample: "观察信号与决策节奏" },
];

export default function SettingsPage() {
  const [repos] = useState(() => getRepositories());
  const workspace = useProductWorkspace();
  const {
    chineseFont,
    displayLocale,
    latinFont,
    locale,
    setChineseFont,
    setLatinFont,
    setLocale,
  } = useLanguage();
  const t = copy[locale];
  const [showClearModal, setShowClearModal] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [clearError, setClearError] = useState("");
  const [message, setMessage] = useState("");
  const [eraseConfirmation, setEraseConfirmation] = useState("");
  const [erasing, setErasing] = useState(false);
  const [eraseStatus, setEraseStatus] = useState("");
  async function eraseAccount() {
    if (erasing || eraseConfirmation !== "DELETE MY ACCOUNT") return;
    setErasing(true);
    try {
      const result = await fetch("/api/privacy/account", {
        method: "DELETE", headers: {"content-type": "application/json"},
        body: JSON.stringify({confirmation: eraseConfirmation}),
      });
      if (result.ok) { workspace.clearWorkspace(); window.location.assign("/login"); return; }
      const code = (await result.json()).error_code;
      const signIn = result.status === 401 || code === "recent_login_required";
      setEraseStatus(signIn
        ? (locale === "zh" ? "请重新登录，再确认删除。" : "Sign in again, then confirm deletion.")
        : (locale === "zh" ? "暂时无法完成删除，请稍后重试。" : "Deletion could not be completed. Try again."));
    } catch {
      setEraseStatus(locale === "zh" ? "连接中断，请重新登录核对账户状态。" : "Connection lost. Sign in again to check your account.");
    } finally { setErasing(false); }
  }
  function exportWorkspacePreferences() {
    const content = JSON.stringify({ version: 1, preferences: workspace.prefs, language: displayLocale, latinFont, chineseFont }, null, 2);
    const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "astraloom-preferences.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage(locale === "zh" ? "已导出当前浏览器的显示偏好。" : "Display preferences exported.");
  }

  function clearBrowserDrafts() {
    if (confirmText !== "CLEAR LOCAL DATA") {
      setMessage(t.typeMessage);
      return;
    }

    try {
      const scoped = repos.seedContexts.load();
      const seedContext = scoped.ok ? scoped.data : null;
      const results = seedContext ? [repos.feedback.clearDraft(seedContext.id), repos.reports.clearDraft(seedContext.id), repos.simulations.clearDraft(seedContext.id), repos.relationGraphs.clearDraft(seedContext.id), repos.agentProfiles.clearDraft(seedContext.id), repos.keyPeople.clearDraft(seedContext.id), repos.safetyReviews.clearDraft(seedContext.id)] : [];
      results.push(repos.billingSupport.clearDraft());
      if (results.some(result => !result.ok)) throw new Error("Local cleanup incomplete");
      clearLocalSupportDrafts();
      if (!repos.seedContexts.clearDraft().ok) throw new Error("Case cleanup incomplete");
    } catch {
      setClearError(locale === "zh" ? "清理没有全部完成，部分草稿可能已清理。请保留此页并重试；账户资料未删除。" : "Cleanup did not fully complete; some drafts may already be cleared. Keep this page and retry. Account data was not deleted.");
      return;
    }
    setClearError("");
    setConfirmText("");
    setShowClearModal(false);
    setMessage(t.clearMessage);
  }

  return (
    <AppShell>
      <main id="main-content" className="mx-auto w-full max-w-6xl py-4">
      <MonolithCard className="mb-6" innerClassName="flex flex-wrap items-center justify-between gap-5 p-6 sm:p-8">
        <div>
          <h1 className="astral-ink-moonlight max-w-4xl text-3xl font-normal sm:text-5xl" style={{ fontFamily: "var(--font-display)" }}>
            {t.title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--text-secondary)]">
            {t.intro}
          </p>
        </div>
        <ButtonLink href="/app/archive" variant="secondary" className="px-4 py-2">
          {t.openArchive}
        </ButtonLink>
      </MonolithCard>

      {message ? (
        <p className="mb-5 rounded-md border border-[#568262]/20 bg-[var(--mf-accent-soft)] px-4 py-3 text-sm text-[var(--verified-green)]">
          {message}
        </p>
      ) : null}

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(260px,340px)]">
        <div className="min-w-0 space-y-5">
          <MonolithCard cornerStars={false} innerClassName="space-y-4 p-6">
            <h2 className="text-xl font-normal" style={{ fontFamily: "var(--font-display)" }}>
              {locale === "zh" ? "推演显示" : "Simulation display"}
            </h2>
            <AstralEscapement checked={workspace.prefs.showFloatingDialogues}
              onChange={showFloatingDialogues => workspace.setPrefs({ showFloatingDialogues })}>
              {locale === "zh" ? "在星图中显示悬浮事件文字" : "Show event callouts on the star map"}
            </AstralEscapement>
            <Button variant="horizon" type="button" onClick={exportWorkspacePreferences}>
              {locale === "zh" ? "导出显示偏好 JSON" : "Export display preferences"}
            </Button>
          </MonolithCard>
          <SurfaceCard className="p-6">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t.languageTitle}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
              {t.languageBody}
            </p>
            <p className="mt-3 text-xs leading-6 text-[var(--signal-cyan)]">{locale === "zh" ? "修改后立即保存在当前浏览器，无需再次保存。" : "Changes are saved immediately in this browser."}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {languageOptions.map((option) => (
                <button
                  key={option.locale}
                  type="button"
                  onClick={() => setLocale(option.locale)}
                  aria-pressed={displayLocale === option.locale}
                  className={`min-h-11 rounded-md border px-4 py-2 text-sm font-semibold ${
                    displayLocale === option.locale
                      ? "border-[var(--mf-border-strong)] bg-[var(--mf-accent-soft)] text-[var(--signal-cyan)]"
                      : "border-[var(--mf-border)] bg-[var(--bg-deep-navy)] text-[var(--text-secondary)]"
                  }`}
                >
                  {option.nativeLabel}
                </button>
              ))}
            </div>
            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <FontPreferenceGroup
                title={locale === "zh" ? "英文字体" : "English font"}
                description={
                  locale === "zh"
                    ? "用于英文导航、标签、数据字段和技术细节。"
                    : "Used for English navigation, labels, data fields, and technical details."
                }
                activeValue={latinFont}
                options={latinFontOptions}
                locale={locale}
                onChange={setLatinFont}
              />
              <FontPreferenceGroup
                title={locale === "zh" ? "中文字体" : "Chinese font"}
                description={
                  locale === "zh"
                    ? "用于中文标题、段落和结果解释。"
                    : "Used for Chinese headings, paragraphs, and interpretation copy."
                }
                activeValue={chineseFont}
                options={chineseFontOptions}
                locale={locale}
                onChange={setChineseFont}
              />
            </div>
          </SurfaceCard>

          <SurfaceCard className="p-6">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t.privacyTitle}
            </h2>
            <div className="mt-3 space-y-2 text-sm leading-6 text-[var(--text-secondary)]">
              {t.privacyItems.map((item) => (
                <p key={item}>{item}</p>
              ))}
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => { setConfirmText(""); setClearError(""); setShowClearModal(true); }}
              className="mt-5 px-4 py-3"
            >
              {t.clearDrafts}
            </Button>
            <details className="mt-6">
              <summary>{locale === "zh" ? "永久删除我的账户和沙盘记录" : "Permanently delete my account and sandbox history"}</summary>
              <label className="mt-3 block">
                {locale === "zh" ? "此操作无法撤销。请在重新登录后 15 分钟内输入 DELETE MY ACCOUNT 确认。" : "This cannot be undone. Within 15 minutes of signing in, enter DELETE MY ACCOUNT."}
                <input className="mf-input mt-2" autoComplete="off" value={eraseConfirmation} onChange={e => setEraseConfirmation(e.target.value)} />
              </label>
              <Button disabled={erasing || eraseConfirmation !== "DELETE MY ACCOUNT"} onClick={eraseAccount}>{locale === "zh" ? "确认永久删除" : "Confirm permanent deletion"}</Button>
              <p role="status">{eraseStatus}</p>
            </details>
          </SurfaceCard>

        </div>

        <aside className="h-fit space-y-5">
          <SurfaceCard className="p-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {locale === "zh" ? "订阅、费用与支持" : "Subscription, costs & support"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
              {locale === "zh" ? "打开费用页查看当前可用服务，或联系产品支持。" : "Check available services on the billing page or contact support."}
            </p>
            <div className="mt-4 flex flex-wrap gap-3"><ButtonLink href="/app/support" variant="secondary" className="px-4 py-3">
              {t.support}
            </ButtonLink>
            <ButtonLink href="/app/billing" variant="secondary" className="px-4 py-3">{locale === "zh" ? "查看费用与额度" : "View costs and usage"}</ButtonLink></div>
          </SurfaceCard>
        </aside>
      </section>

      {showClearModal ? (
        <EvidenceDrawerShell heading={t.clearTitle} onClose={() => { setShowClearModal(false); setConfirmText(""); }}>
          <section className="w-full max-w-lg rounded-lg border border-[var(--mf-border)] bg-[var(--bg-deep-navy)] p-6 shadow-[0_24px_80px_rgba(17,21,15,0.22)]">
            <StatusPill tone="caution">{t.localOnly}</StatusPill>
            <p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">
              {t.clearBody}
            </p>
            <label className="mt-4 block">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                {t.typeClear}
              </span>
              <input
                value={confirmText}
                onChange={(event) => setConfirmText(event.target.value)}
                className="mt-2 w-full rounded-md border border-[var(--mf-border)] px-3 py-3 text-sm"
              />
            </label>
            {clearError ? <p role="alert" className="mt-3 text-sm leading-7 text-[var(--evidence-gold)]">{clearError}</p> : null}
            <div className="mt-5 flex flex-wrap gap-3">
              <Button
                type="button"
                onClick={clearBrowserDrafts}
                disabled={confirmText !== "CLEAR LOCAL DATA"}
              >
                {t.clearLocal}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => { setShowClearModal(false); setConfirmText(""); }}
              >
                {t.keepData}
              </Button>
            </div>
          </section>
        </EvidenceDrawerShell>
      ) : null}
      </main>
    </AppShell>
  );
}

function FontPreferenceGroup<T extends string>({
  title,
  description,
  activeValue,
  options,
  locale,
  onChange,
}: {
  title: string;
  description: string;
  activeValue: T;
  options: Array<{ value: T; en: string; zh: string; sample: string }>;
  locale: "en" | "zh";
  onChange: (value: T) => void;
}) {
  return (
    <section className="rounded-lg border border-[var(--mf-border)] bg-[var(--bg-deep-navy)] p-4">
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">{description}</p>
      <div className="mt-3 grid gap-2">
        {options.map((option) => {
          const active = option.value === activeValue;

          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              aria-pressed={active}
              className={`rounded-md border px-3 py-3 text-left transition ${
                active
                  ? "border-[var(--mf-border-strong)] bg-[var(--mf-accent-soft)] text-[var(--signal-cyan)]"
                  : "border-[var(--mf-border)] bg-[var(--bg-deep-navy)] text-[var(--text-secondary)] hover:border-[#568262]/40 hover:bg-[var(--mf-accent-soft)]"
              }`}
            >
              <span className="block text-sm font-semibold">
                {locale === "zh" ? option.zh : option.en}
              </span>
              <span
                className={`mt-1 block text-base ${
                  active ? "text-white/72" : "text-[var(--text-secondary)]"
                }`}
              >
                {option.sample}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
