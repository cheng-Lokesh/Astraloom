"use client";

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";

export type WorkspacePrefs = { showFloatingDialogues: boolean };
type ChecklistItem = { id: string; text: string; done: boolean };
type LocalWorkspace = {
  prefs: WorkspacePrefs;
  pinnedRuns: string[];
  checklists: Record<string, ChecklistItem[]>;
};

const savedKey = "astraloom.workspace.preferences.v2";
const decisionKey = "astraloom.workspace.active-run";
const change = "astraloom-workspace-changed";
const empty: LocalWorkspace = { prefs: { showFloatingDialogues: true }, pinnedRuns: [], checklists: {} };
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(change, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(change, listener);
  };
}

function serverState() { return empty; }
function serverRun() { return null; }

export function createWorkspaceStore(owner: string | null | undefined) {
  const localKey = savedKey + "." + (owner ?? "guest");
  const runKey = decisionKey + "." + (owner ?? "guest");
  let snapshot = empty;
  let raw: string | null | undefined;
  let currentRun: string | null = null;
  function readLocal(): LocalWorkspace {
    if (owner === undefined) return snapshot;
    try {
      const saved = localStorage.getItem(localKey);
      if (saved === raw) return snapshot;
      raw = saved;
      const data = saved ? JSON.parse(saved) as Partial<LocalWorkspace> : {};
      snapshot = {
        prefs: { showFloatingDialogues: data.prefs?.showFloatingDialogues !== false },
        pinnedRuns: Array.isArray(data.pinnedRuns) ? data.pinnedRuns.filter((id) => typeof id === "string" && uuid.test(id)) : [],
        checklists: data.checklists && typeof data.checklists === "object" ? data.checklists : {},
      };
    } catch { /* keep the in-memory state if storage is unavailable */ }
    return snapshot;
  }

  function readRun() {
    if (owner === undefined) return currentRun;
    try {
      const value = sessionStorage.getItem(runKey);
      return value && uuid.test(value) ? value : null;
    } catch { return currentRun; }
  }

  function changeLocal(update: (current: LocalWorkspace) => LocalWorkspace) {
    snapshot = update(readLocal());
    try {
      const value = JSON.stringify(snapshot);
      if (owner !== undefined) localStorage.setItem(localKey, value);
      raw = value;
    } catch { /* state is still usable for this session */ }
    window.dispatchEvent(new Event(change));
  }

  function selectRun(runId: string | null) {
    if (runId && !uuid.test(runId)) return;
    currentRun = runId;
    try {
      if (owner !== undefined) {
        if (runId) sessionStorage.setItem(runKey, runId);
        else sessionStorage.removeItem(runKey);
      }
    } catch { /* preserve the current tab selection in memory */ }
    window.dispatchEvent(new Event(change));
  }

  function togglePin(runId: string) {
    changeLocal((state) => ({ ...state, pinnedRuns: state.pinnedRuns.includes(runId)
      ? state.pinnedRuns.filter((id) => id !== runId) : [...state.pinnedRuns, runId] }));
  }

  function changeChecklist(runId: string, update: (items: ChecklistItem[]) => ChecklistItem[]) {
    if (!uuid.test(runId)) return;
    changeLocal((state) => ({ ...state, checklists: { ...state.checklists, [runId]: update(state.checklists[runId] ?? []) } }));
  }

  function setPrefs(prefs: WorkspacePrefs) { changeLocal((state) => ({ ...state, prefs })); }
  function clearWorkspace() { changeLocal(() => empty); selectRun(null); }

  return { readLocal, readRun, selectRun, togglePin, changeChecklist, setPrefs, clearWorkspace };
}

const WorkspaceContext = createContext(createWorkspaceStore(null));

export function ProductWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [owner, setOwner] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let mounted = true;
    let unsubscribe: (() => void) | undefined;
    void import("@/lib/supabase/client").then(({ createBrowserSupabaseClient }) => {
      if (!mounted) return;
      const client = createBrowserSupabaseClient();
      if (!client) { setOwner(null); return; }
      const subscription = client.auth.onAuthStateChange((_event, session) => {
        if (mounted) setOwner(session?.user.id ?? null);
      }).data.subscription;
      unsubscribe = () => subscription?.unsubscribe();
    });
    return () => { mounted = false; unsubscribe?.(); };
  }, []);
  const services = useMemo(() => createWorkspaceStore(owner), [owner]);
  return <WorkspaceContext.Provider value={services}>{children}</WorkspaceContext.Provider>;
}

export function useProductWorkspace() {
  const actions = useContext(WorkspaceContext);
  const local = useSyncExternalStore(subscribe, actions.readLocal, serverState);
  const runId = useSyncExternalStore(subscribe, actions.readRun, serverRun);
  return { ...local, runId, ...actions };
}
