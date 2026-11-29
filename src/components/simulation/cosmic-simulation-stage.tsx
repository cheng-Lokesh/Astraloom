"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Button, ButtonLink, EpistemicSigil, TextInput } from "@/components/ui-foundation";
import type { FormalSandboxResultProjection } from "@/lib/formal-sandbox/client";
import { useProductWorkspace } from "@/lib/product-workspace/store";
import { mountCosmicCanvas } from "./cosmic-canvas";
import { buildCosmicScenes, cosmicDuration, type CosmicScene } from "./cosmic-scene";
import styles from "./cosmic-simulation-stage.module.css";

const emptyScene: CosmicScene = { key: "waiting", label: "推演星图", people: [], events: [] };
const mediaQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotion(callback: () => void) {
  const query = window.matchMedia(mediaQuery);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

export function CosmicSimulationStage({ runId, projection, active = true, progress }: {
  runId?: string;
  projection?: FormalSandboxResultProjection;
  active?: boolean;
  progress?: { title: string; message: string; actions?: React.ReactNode };
}) {
  const scenes = useMemo(() => projection ? buildCosmicScenes(projection) : [emptyScene], [projection]);
  const [sceneKey, setSceneKey] = useState("");
  const scene = scenes.find(({ key }) => key === sceneKey) ?? scenes[0];

  return <CosmicStageView key={scene.key} {...{ active, progress, runId, scene, scenes, setSceneKey }} />;
}

function CosmicStageView({ active, progress, runId, scene, scenes, setSceneKey }: {
  active: boolean;
  progress?: { title: string; message: string; actions?: React.ReactNode };
  runId?: string;
  scene: CosmicScene;
  scenes: CosmicScene[];
  setSceneKey: (key: string) => void;
}) {
  const { prefs } = useProductWorkspace();
  const canvas = useRef<HTMLCanvasElement>(null);
  const callout = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof mountCosmicCanvas>>(null);
  const [time, setTime] = useState(0);
  const elapsed = useRef(0);
  const [play, setPlay] = useState(true);
  const [orbit, setOrbit] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [bubbles, setBubbles] = useState<boolean>();
  const [hiddenOnly, setHiddenOnly] = useState(false);
  const [drawer, setDrawer] = useState(true);
  const [tab, setTab] = useState<"people" | "branches" | "actions">("people");
  const [selected, setSelected] = useState(scene.people[0]?.key ?? "");
  const [notice, setNotice] = useState("");
  const [question, setQuestion] = useState("");
  const [tone, setTone] = useState("温和试探");
  const [reply, setReply] = useState<{ person: string; text: string; stepKeys?: string[] }>();
  const [asking, setAsking] = useState(false);
  const request = useRef<AbortController>(null);
  const reduced = useSyncExternalStore(subscribeMotion, () => window.matchMedia(mediaQuery).matches, () => false);

  const duration = cosmicDuration(scene);
  const playing = active && play && !reduced && time < duration;
  const showBubbles = bubbles ?? prefs.showFloatingDialogues;
  const events = scene.events.filter((event) => !hiddenOnly || event.hidden);
  const current = events.findLast((event) => event.at <= time);
  const person = scene.people.find(({ key }) => key === selected);
  const personEvents = events.filter((event) => event.people.includes(selected));
  const forkHref = runId ? `/app/start?revise_run=${encodeURIComponent(runId)}` : "/app/preview/fork";
  const resultHref = runId ? `/app/simulation/result?run_id=${encodeURIComponent(runId)}` : "";
  const hasHiddenEvents = scene.events.some((event) => event.hidden);

  useEffect(() => {
    if (!canvas.current || !callout.current || !active) return;
    const instance = mountCosmicCanvas(canvas.current, callout.current, scene, (seconds) => {
      elapsed.current = seconds;
      setTime(seconds);
    }, (key) => {
      setSelected(key);
      setDrawer(true);
      setTab("people");
    });
    engine.current = instance;
    if (elapsed.current) instance?.seek(elapsed.current);
    return () => { instance?.dispose(); engine.current = null; };
  }, [active, scene]);
  useEffect(() => {
    engine.current?.update({ playing, orbit, bubbles: showBubbles, hiddenOnly, speed, reduced });
  }, [active, scene, playing, orbit, showBubbles, hiddenOnly, speed, reduced]);
  useEffect(() => () => request.current?.abort(), []);

  function seek(value: number) {
    setPlay(false);
    engine.current?.seek(value);
    elapsed.current = value;
    setTime(value);
  }
  function togglePlay() {
    if (reduced) {
      seek(events.find((event) => event.at > time)?.at ?? 0);
      return;
    }
    if (time >= duration) engine.current?.seek(0);
    setPlay(!playing || time >= duration);
  }
  function focusPerson(key: string) {
    setSelected(key);
    const first = scene.events.find((event) => event.people.includes(key));
    if (first && key !== scene.people[0]?.key && time < first.at) seek(first.at);
    engine.current?.focus(key);
  }
  function download() {
    canvas.current?.toBlob((blob) => {
      if (!blob) { setNotice("暂时无法导出星图。"); return; }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "astraloom-star-map.png";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("星图已导出");
    }, "image/png");
  }
  async function interrogate() {
    if (!runId || !person || question.trim().length < 2 || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const agentKey = person.key;
    setAsking(true);
    setReply(undefined);
    try {
      const response = await fetch("/api/workspace/interrogate", {
        method: "POST", headers: { "content-type": "application/json" }, signal: controller.signal,
        body: JSON.stringify({ runId, agentId: agentKey, message: question.trim(), tone, pathKey: scene.key.split("/")[0] }),
      });
      const data = await response.json();
      if (!response.ok || data.mode !== "simulation" || typeof data.reply !== "string") throw new Error();
      const stepKeys: string[] = Array.isArray(data.evidenceStepKeys)
        ? data.evidenceStepKeys.filter((step: unknown) => typeof step === "string" && /^step-[1-9]\d*$/.test(step)) : [];
      setReply({ person: agentKey, text: data.reply, stepKeys });
      setQuestion("");
    } catch {
      if (!controller.signal.aborted) setReply({ person: agentKey, text: "暂时无法获得模拟回复，请稍后再试。" });
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setAsking(false);
    }
  }

  return (
    <section aria-label="3D 深空沙盘" className={styles.stage}>
      <header className={styles.titlebar}>
        <div>
          <p className={styles.kicker}>ASTRALOOM / SIMULATION STUDIO</p>
          <h1>{progress?.title ?? "3D 深空沙盘"}</h1>
        </div>
        {progress ? <p role="status" className={styles.status}>{progress.message}</p>
          : <EpistemicSigil state="simulation">条件模拟</EpistemicSigil>}
        {!progress && <div className={styles.speedRow} aria-label="回放速度">
          {[0.5, 1, 2].map((value) => <button key={value} type="button" aria-pressed={speed === value}
            onClick={() => setSpeed(value)}>{value}×</button>)}
        </div>}
        {!progress && !drawer && <button type="button" aria-controls="cosmic-drawer" onClick={() => setDrawer(true)}>打开推演检视</button>}
      </header>

      <div className={styles.workspace} data-drawer={!progress && drawer}>
        <div className={styles.viewport}>
          <canvas ref={canvas} className={styles.canvas} aria-hidden="true" onPointerDown={() => setOrbit(false)} />
          <div ref={callout} hidden className={styles.callout} />
          <div className={styles.caption}>
            <span>{progress ? "深空观测" : scene.label}</span>
            <small>{progress ? "等待推演记录" : "金线 · 事件关联　灰蓝细网 · 空间背景"}</small>
          </div>
          <div className={styles.camera} aria-label="星图视角">
            <button type="button" onClick={() => engine.current?.zoom(0.8)} aria-label="放大">＋</button>
            <button type="button" onClick={() => engine.current?.zoom(1.25)} aria-label="缩小">−</button>
            <button type="button" onClick={() => engine.current?.top()} aria-label="俯视">⊤</button>
            <button type="button" onClick={() => { engine.current?.reset(); setOrbit(false); }} aria-label="重置视角">⌖</button>
            <button type="button" onClick={() => setOrbit(!orbit)} disabled={reduced} aria-pressed={orbit} aria-label="自动环绕">◎</button>
            {!progress && <button type="button" aria-pressed={showBubbles} aria-label="悬浮事件文字"
              onClick={() => setBubbles(!showBubbles)}>▤</button>}
          </div>
          {progress ? <div className={styles.progressActions}>{progress.actions}</div> : <div className={styles.mapBottom}>
            <p aria-live="polite">{current?.label ?? (scene.events.length ? "从决策原点开始" : "这条路径暂无记录可回放")}</p>
            <button type="button" onClick={download}>导出 PNG</button>
          </div>}
        </div>

        {!progress && <footer className={styles.transport}>
          <div className={styles.timeline}>
            <button type="button" onClick={togglePlay} disabled={!duration}>{reduced ? "下一事件" : playing ? "暂停" : "播放"}</button>
            <button type="button" onClick={() => { engine.current?.seek(0); setPlay(true); }} disabled={!duration}>重播</button>
            <label className="sr-only" htmlFor="cosmic-timeline">回放时间轴</label>
            <input id="cosmic-timeline" type="range" min={0} max={duration || 1} step={0.05} value={time}
              onChange={(event) => seek(Number(event.target.value))} disabled={!duration} />
            <span className={styles.timestamp}>{time.toFixed(1)} / {duration.toFixed(1)} 秒</span>
          </div>
          <div className={styles.transportActions}>
            {hasHiddenEvents && <button type="button" aria-pressed={hiddenOnly} onClick={() => setHiddenOnly(!hiddenOnly)}>仅看暗线</button>}
            <ButtonLink href={forkHref} variant="horizon">换个条件分叉</ButtonLink>
            {runId && <ButtonLink href={`${resultHref}#run-result-overview`} variant="meridian">查看结论与依据 ↓</ButtonLink>}
          </div>
          {notice && <p className={styles.muted} role="status">{notice}</p>}
        </footer>}

        {!progress && drawer && <aside className={styles.drawer} aria-label="推演检视">
          <div className={styles.drawerHeader}>
            <strong>推演检视</strong>
            <button type="button" aria-expanded={drawer} aria-controls="cosmic-drawer" onClick={() => setDrawer(!drawer)}>{drawer ? "收起" : "展开"}</button>
          </div>
          <div id="cosmic-drawer">
            <nav className={styles.tabs} aria-label="检视视图">
              {([["people", "人物盘问"], ["branches", "平行分支"], ["actions", "行动与续演"]] as const).map(([key, label]) =>
                <button type="button" key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>)}
            </nav>
            <div className={styles.drawerBody}>
              {tab === "people" && <>
                <label htmlFor="cosmic-person">选择一个人物</label>
                <select id="cosmic-person" value={selected} onChange={(event) => focusPerson(event.target.value)} disabled={!scene.people.length}>
                  {!scene.people.length && <option value="">当前没有人物记录</option>}
                  {scene.people.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                </select>
                {person && <h2>{person.label}</h2>}
                <p className={styles.muted}>与此角色相关的模拟事件</p>
                {personEvents.length ? <ol className={styles.events}>{personEvents.map((event) =>
                  <li key={`${event.stepKey}:${event.at}`}><button type="button" aria-pressed={current?.stepKey === event.stepKey}
                    onClick={() => seek(event.at)}>{event.label}</button></li>)}</ol>
                  : <p className={styles.muted}>暂无相关事件。</p>}
                {runId && <ButtonLink href={`/app/agents?run_id=${encodeURIComponent(runId)}`} variant="meridian">查看人物库</ButtonLink>}
                {runId && person && <form onSubmit={(event) => { event.preventDefault(); void interrogate(); }} className={styles.form}>
                  <label htmlFor="cosmic-tone">对话方式</label>
                  <select id="cosmic-tone" value={tone} onChange={(event) => setTone(event.target.value)}>
                    <option>温和试探</option><option>直接亮底牌</option><option>情感共鸣</option>
                  </select>
                  <label htmlFor="cosmic-question">询问模拟角色</label>
                  <TextInput id="cosmic-question" value={question} onChange={(event) => setQuestion(event.target.value)}
                    maxLength={400} placeholder="在这些条件下，你会怎么回应？" />
                  <Button variant="horizon" disabled={question.trim().length < 2 || asking} type="submit">{asking ? "正在生成模拟回复…" : "发送问题"}</Button>
                  {reply?.person === selected && <>
                    <p role="status">{reply.stepKeys ? "△ 模拟 · " : ""}{reply.text}</p>
                    {scene.events.filter((event) => reply.stepKeys?.includes(event.stepKey)).map((event, index) =>
                      <Button key={event.stepKey} variant="meridian" type="button" onClick={() => seek(event.at)}>
                        跳到依据事件 {index + 1}
                      </Button>)}
                  </>}
                </form>}
              </>}
              {tab === "branches" && <>
                <label htmlFor="cosmic-path">选择回放路径</label>
                <select id="cosmic-path" value={scene.key} onChange={(event) => setSceneKey(event.target.value)}>
                  {scenes.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                </select>
                <p className={styles.muted}>每条路径按原推演记录回放。</p>
                {runId && <ButtonLink href={`/app/compare?run_id=${encodeURIComponent(runId)}`} variant="horizon">打开对比实验室</ButtonLink>}
              </>}
              {tab === "actions" && <>
                {runId ? <>
                  <ButtonLink href={`${resultHref}#run-outcome-observations`} variant="horizon">记录现实新进展</ButtonLink>
                  <ButtonLink href={`/app/actions?run_id=${encodeURIComponent(runId)}`} variant="horizon">查看行动清单</ButtonLink>
                  <ButtonLink href={forkHref} variant="meridian">调整条件并发起新一轮</ButtonLink>
                </> : <ButtonLink href="/app/new/intake" variant="eclipse">用自己的处境发起推演</ButtonLink>}
              </>}
            </div>
          </div>
        </aside>}
      </div>

    </section>
  );
}
