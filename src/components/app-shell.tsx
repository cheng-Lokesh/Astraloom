"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { AstralBackdrop } from "@/components/astral-backdrop";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useLanguage } from "@/components/language-provider";
import { LocalizedTextLayer } from "@/components/localized-text-layer";
import { ButtonLink } from "@/components/ui-foundation";
import { BRAND_NAME } from "@/lib/brand";
import { useProductWorkspace } from "@/lib/product-workspace/store";
import { WorkspaceTools } from "./workspace-tools";
import styles from "./workspace-shell.module.css";

type NavGlyphId =
  | "dashboard"
  | "studio"
  | "compare"
  | "agents"
  | "evidence"
  | "actions"
  | "archive"
  | "settings";

const groups = [
  {
    label: "推演",
    english: "SIMULATION",
    entries: [
      { path: "/app/dashboard", label: "决策总控台", english: "Decision desk", glyph: "dashboard" as NavGlyphId },
      { path: "/app/simulation/running", label: "3D 深空沙盘", english: "Simulation studio", glyph: "studio" as NavGlyphId },
      { path: "/app/compare", label: "平行分支实验室", english: "Branch lab", glyph: "compare" as NavGlyphId },
    ],
  },
  {
    label: "决策与回访",
    english: "OBSERVATORY",
    entries: [
      { path: "/app/agents", label: "人物智能体库", english: "Agents", glyph: "agents" as NavGlyphId },
      { path: "/app/evidence", label: "现实证据库", english: "Evidence", glyph: "evidence" as NavGlyphId },
      { path: "/app/actions", label: "行动与现实追踪", english: "Actions & follow-up", glyph: "actions" as NavGlyphId },
      { path: "/app/archive", label: "档案与校准复盘", english: "Archive", glyph: "archive" as NavGlyphId },
    ],
  },
  {
    label: "账户",
    english: "SANCTUARY",
    entries: [
      { path: "/app/settings", label: "偏好、订阅与隐私", english: "Preferences & privacy", glyph: "settings" as NavGlyphId },
    ],
  },
] as const;

const destinations = groups.flatMap((group) => [...group.entries]);

function isCurrent(pathname: string, href: string) {
  return href === "/app/simulation/running" ? pathname.startsWith("/app/simulation/") : pathname === href;
}

export function AppShell({
  children,
  navigation = "formal",
  fullBleed = false,
}: {
  children: React.ReactNode;
  navigation?: "formal" | "isolated";
  fullBleed?: boolean;
}) {
  const pathname = usePathname();
  const language = useLanguage();
  const zh = language.locale === "zh";
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const workspace = useProductWorkspace();
  const open = menuPath === pathname;
  const active = destinations.find(({ path }) => isCurrent(pathname, path));

  useEffect(() => {
    if (!open) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuPath(null);
    }
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [open]);

  if (navigation === "isolated") {
    return (
      <div className={styles.isolated} data-localized-app-root data-localized-pathname={pathname}>
        <LocalizedTextLayer />
        <div className="app-cinematic-main mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">{children}</div>
      </div>
    );
  }

  function href(path: string) {
    const runId = workspace.runId;
    if (!runId) return path;
    if (path === "/app/simulation/running") return `/app/simulation/result?run_id=${encodeURIComponent(runId)}`;
    if (path === "/app/compare" || path === "/app/agents" || path === "/app/evidence" || path === "/app/actions") {
      return `${path}?run_id=${encodeURIComponent(runId)}`;
    }
    return path;
  }

  return (
    <div
      className={styles.shell}
      data-collapsed={collapsed}
      data-localized-app-root
      data-localized-pathname={pathname}
    >
      <AstralBackdrop />
      <LocalizedTextLayer />
      <a className={styles.skip} href="#main-content">
        {zh ? "跳至主要内容" : "Skip to content"}
      </a>

      <aside className={styles.sidebar} data-open={open} id="workspace-navigation">
        <div className={styles.brandRow}>
          <Link href="/app/dashboard" className={styles.brand} aria-label={BRAND_NAME}>
            <span className={styles.brandEmblem} aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="0.85" strokeOpacity="0.45" />
                <path
                  d="M12 3.5L13.7 10.3L20.5 12L13.7 13.7L12 20.5L10.3 13.7L3.5 12L10.3 10.3L12 3.5Z"
                  fill="currentColor"
                  fillOpacity="0.92"
                />
              </svg>
            </span>
            <span className={`${styles.navText} ${styles.wordmark}`} data-brand-wordmark>
              {BRAND_NAME}
            </span>
          </Link>

          <button
            type="button"
            className={styles.collapse}
            onClick={() => setCollapsed(!collapsed)}
            aria-label={zh ? "折叠侧栏" : "Collapse sidebar"}
            aria-expanded={!collapsed}
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect x="2" y="2.5" width="12" height="11" rx="1" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.6" />
              <line x1="6" y1="2.5" x2="6" y2="13.5" stroke="currentColor" strokeWidth="1.1" />
              <path
                d={collapsed ? "M9 6L11 8L9 10" : "M11 6L9 8L11 10"}
                stroke="currentColor"
                strokeWidth="1.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        <ButtonLink
          variant="eclipse"
          className={styles.new}
          href="/app/new/intake"
          aria-label={zh ? "新建推演" : "New simulation"}
        >
          <span aria-hidden="true" className={styles.ctaStar}>
            ✦
          </span>
          <span className={styles.navText}>{zh ? "新建推演" : "New simulation"}</span>
        </ButtonLink>

        <div className={styles.navHairline} aria-hidden="true" />

        <nav className={styles.groups} aria-label={zh ? "主导航" : "Main navigation"}>
          {groups.map((group) => (
            <div key={group.label} className={styles.group}>
              <p className={styles.navText}>
                {zh ? `${group.english} · ${group.label}` : group.english}
              </p>
              {group.entries.map((entry) => {
                const label = zh ? entry.label : entry.english;
                return (
                  <Link
                    key={entry.path}
                    href={href(entry.path)}
                    aria-current={isCurrent(pathname, entry.path) ? "page" : undefined}
                    title={label}
                    aria-label={label}
                    onClick={() => setMenuPath(null)}
                  >
                    <span className={styles.icon} aria-hidden="true">
                      <NavGlyph glyph={entry.glyph} />
                    </span>
                    <span className={styles.navText}>{label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className={styles.sideFooter}>
          <LanguageSwitcher />
          <p className={styles.motto}>
            <span aria-hidden="true" className={styles.mottoGlyph}>
              ◈
            </span>
            <span>{zh ? "把选择先放进沙盘预演" : "Rehearse choices before you act"}</span>
          </p>
        </div>
      </aside>

      {open ? (
        <button
          type="button"
          aria-label={zh ? "关闭导航" : "Close navigation"}
          className={styles.scrim}
          onClick={() => setMenuPath(null)}
        />
      ) : null}

      <header className={styles.top}>
        <button
          type="button"
          className={styles.menu}
          aria-label={zh ? "菜单" : "Menu"}
          aria-controls="workspace-navigation"
          aria-expanded={open}
          onClick={() => setMenuPath(open ? null : pathname)}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <line x1="2" y1="5" x2="14" y2="5" stroke="currentColor" strokeWidth="1.2" />
            <line x1="2" y1="11" x2="11" y2="11" stroke="currentColor" strokeWidth="1.2" />
          </svg>
          <span>{zh ? "菜单" : "Menu"}</span>
        </button>

        <span className={styles.location}>
          <span aria-hidden="true" className={styles.locationStar}>
            ✦
          </span>
          <span>{active ? (zh ? active.label : active.english) : BRAND_NAME}</span>
        </span>

        <WorkspaceTools
          destinations={destinations.map(({ label, english, path }) => ({
            label: zh ? label : english,
            href: href(path),
          }))}
        />
      </header>

      <div className={styles.content} data-full-bleed={fullBleed}>
        {children}
      </div>
    </div>
  );
}

function NavGlyph({ glyph }: { glyph: NavGlyphId }) {
  switch (glyph) {
    case "dashboard":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="10" r="7.2" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.65" />
          <path d="M10 5.2L14.8 10L10 14.8L5.2 10L10 5.2Z" stroke="currentColor" strokeWidth="1.15" />
          <circle cx="10" cy="10" r="1.2" fill="currentColor" />
        </svg>
      );
    case "studio":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="10" r="6.8" stroke="currentColor" strokeWidth="1.1" />
          <circle cx="10" cy="10" r="2.8" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.7" />
          <circle cx="15.2" cy="5.5" r="1.3" fill="currentColor" />
        </svg>
      );
    case "compare":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
          <path d="M3 10H8" stroke="currentColor" strokeWidth="1.15" />
          <path d="M8 10C10.5 10 11.5 5.5 16.5 5.5" stroke="currentColor" strokeWidth="1.15" />
          <path d="M8 10C10.5 10 11.5 14.5 16.5 14.5" stroke="currentColor" strokeWidth="1.15" strokeDasharray="2 2" />
          <circle cx="8" cy="10" r="1.6" fill="currentColor" />
        </svg>
      );
    case "agents":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="5" r="2" stroke="currentColor" strokeWidth="1.15" />
          <circle cx="5" cy="14.5" r="2" stroke="currentColor" strokeWidth="1.15" />
          <circle cx="15" cy="14.5" r="2" stroke="currentColor" strokeWidth="1.15" />
          <path d="M8.8 6.8L6 12.6M11.2 6.8L14 12.6M7 14.5H13" stroke="currentColor" strokeWidth="1" strokeOpacity="0.55" />
        </svg>
      );
    case "evidence":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
          <path d="M10 3L16.5 10L10 17L3.5 10L10 3Z" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.65" />
          <path d="M10 6.5L13.5 10L10 13.5L6.5 10L10 6.5Z" stroke="currentColor" strokeWidth="1.15" />
        </svg>
      );
    case "actions":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="10" r="6.8" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.65" />
          <path d="M7.2 10.2L9.2 12.2L13.4 7.8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "archive":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.1" strokeDasharray="2.5 2.5" strokeOpacity="0.8" />
          <path d="M10 5.8V10L13 12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="10" cy="10" r="1.1" fill="currentColor" />
        </svg>
      );
    case "settings":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="10" r="6.5" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.72" />
          <circle cx="10" cy="10" r="2.4" stroke="currentColor" strokeWidth="1.15" />
          <path d="M10 1.8V4.1M10 15.9V18.2M1.8 10H4.1M15.9 10H18.2" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      );
  }
}
