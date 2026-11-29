"use client";

import { AccountBasisDetails } from "@/components/formal-sandbox/account-basis-details";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { AstralDeductionButton, AstralHorizon, AstralMasterCard, AstralOpticalInput } from "@/components/astraloom/launch-controls";
import { ImportEvidence } from "@/components/decision-workspace/import-evidence";
import { Button, ButtonLink, EpistemicSigil, TextInput } from "@/components/ui-foundation";
import { ScenePlanFields } from "./scene-plan-fields";
import { scenePlanError, suggestedPaths, type ScenePlan } from "@/lib/auto-simulate/scene-plan";
import { createSimulationRequestKeys, launchAutoSimulation, namedParticipant, prepareAutoSimulation, simulationOptions, type AutoSimulateInput } from "@/lib/auto-simulate/orchestrator";

type Fields = Omit<AutoSimulateInput, "privacyAccepted">;
type Prepared = Extract<Awaited<ReturnType<typeof prepareAutoSimulation>>, { ok: true }>["data"];

function initialFields(initialQuestion: string, timeWindow: Fields["timeWindow"]): Fields {
  return {
    question: initialQuestion,
    situationSummary: "",
    timeWindow,
    decisionOptions: "",
    worries: "",
    peopleHint: "",
    forbiddenActions: "",
  };
}

const textarea = "mf-input mt-1 block w-full min-w-0 p-3";
const launchDuration = 2400;

function finishLaunchMotion(startedAt: number, signal: AbortSignal) {
  const remaining = launchDuration - (performance.now() - startedAt);
  if (remaining <= 0 || signal.aborted || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  return new Promise<void>((resolve) => {
    const timer = window.setTimeout(finish, remaining);
    signal.addEventListener("abort", finish, { once: true });

    function finish() {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    }
  });
}

export function FormalIntakeClient({
  embedded = false, initialQuestion = "", initialTimeWindow = "90_days", onBusyChange, evidenceRun,
}: {
  embedded?: boolean;
  initialQuestion?: string;
  initialTimeWindow?: Fields["timeWindow"];
  onBusyChange?: (busy: boolean) => void;
  evidenceRun?: string;
}) {
  const router = useRouter();
  const [fields, setFields] = useState(() => initialFields(initialQuestion, initialTimeWindow));
  const [plan,setPlan] = useState<ScenePlan>({paths:[]});
  const [timingUnavailable,setTimingUnavailable] = useState(false);
  const [applyTiming,setApplyTiming] = useState(false);
  const [allowProvider, setAllowProvider] = useState(false);
  const [consent, setConsent] = useState(false);
  const [prepared, setPrepared] = useState<Prepared>();
  const [manualName, setManualName] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [frozenSelection, setFrozenSelection] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [login, setLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const requests = useRef<ReturnType<typeof createSimulationRequestKeys> | undefined>(undefined);
  const activeRequest = useRef<AbortController>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const Container = embedded ? "section" : "main";
  const options = simulationOptions({ ...fields, privacyAccepted: consent });

  const canApplyTiming = Boolean(plan.resources?.length === 1 && plan.paths.every(path =>
    path.steps.length < (fields.timeWindow === "30_days" ? 3 : 6) && path.steps.every(step => step.kind !== "spend" && !step.whileCondition)));
  useEffect(() => {
    if (prepared) reviewHeading.current?.focus();
  }, [prepared]);
  useEffect(() => () => activeRequest.current?.abort(), []);

  function update<Key extends keyof Fields>(key: Key, value: Fields[Key]) {
    requests.current = undefined;
    setFields(current => ({ ...current, [key]: value }));
    setError("");
  }

  async function submit() {
    if (activeRequest.current) return;
    if (prepared && manualName.trim()) {
      setError("请先把填写的人物添加到确认列表，或清空称呼后继续。");
      return;
    }
    const startedAt = performance.now();
    const keys = requests.current ??= createSimulationRequestKeys();
    const controller = new AbortController();
    activeRequest.current = controller;
    const request: typeof fetch = (url, init) => fetch(url, { ...init, signal: controller.signal });
    setError("");
    setLogin(false);
    setBusy(true);
    onBusyChange?.(true);
    const input = { ...fields, privacyAccepted: consent, allowProvider };
    let navigating = false;
    try {
      if (!prepared) {
        const response = await prepareAutoSimulation(input, keys, setStatus, request);
        if (controller.signal.aborted) return;
        if (response.ok) {
          setPlan({paths:suggestedPaths(options.length ? options : response.data.basis?.proposedActions ?? [],fields.situationSummary)});
          setPrepared(response.data);
          setSelected(response.data.people.filter(person => person.status === "confirmed").map(person => person.id));
        } else {
          setError(response.message);
          setLogin(response.code === "unauthenticated");
        }
        return;
      }
      const issue=scenePlanError(plan,prepared.people.filter(p=>selected.includes(p.id)).map(p=>p.display_name),fields.timeWindow==="30_days"?3:6);
      if (issue) { setError(issue); return; }
      if (plan.paths.some(path=>path.steps.some(s=>s.whileCondition && s.whileCondition!==fields.externalCondition?.trim()))) {setError("外部条件已修改，请重新确认受它影响的步骤。");return;}
      setTimingUnavailable(false);
      setFrozenSelection(true);
      setStatus("正在保存你确认的人物…");
      const response = await launchAutoSimulation({...input,scenePlan:plan,applyTiming:canApplyTiming && applyTiming}, prepared, selected, keys, setStatus, request);
      if (controller.signal.aborted) return;
      if (response.ok) {
        await finishLaunchMotion(startedAt, controller.signal);
        if (controller.signal.aborted) return;
        const route = response.data.status === "completed" ? "result" : "running";
        router.push(`/app/simulation/${route}?run_id=${encodeURIComponent(response.data.runId)}`);
        navigating = true;
        return;
      }
      setTimingUnavailable(response.code === "timing_unavailable");
      setError(response.message);
      setLogin(response.code === "unauthenticated");
    } finally {
      if (!navigating) {
        activeRequest.current = null;
        if (!controller.signal.aborted) {
          setStatus("");
          setBusy(false);
          onBusyChange?.(false);
        }
      }
    }
  }

  const deducing = Boolean(prepared && busy);
  const submitLabel = prepared
    ? (busy ? "星轨推演中…" : frozenSelection ? "继续推演" : "开启星轨推演")
    : (busy ? "正在准备…" : "整理这次推演");

  return <Container id={embedded ? undefined : "main-content"} className={`mx-auto w-full max-w-3xl ${embedded ? "" : "py-4 sm:py-6"}`}>
    <AstralMasterCard deducing={deducing}>
      {prepared ? <header>
        <h2 tabIndex={-1} ref={reviewHeading} className="astral-ink-moonlight text-2xl [font-family:var(--font-display)]">确认人物和要尝试的做法</h2>
        <p className="mt-2 text-sm text-[var(--astral-silver)]">勾选与你的决策有关的人。系统会把拟议行动当作假设进行推演。</p>
      </header> : <header>
        <h1 className="astral-ink-moonlight text-2xl [font-family:var(--font-display)] sm:text-3xl">你想推演哪个决定？</h1>
        <p className="mt-2 text-sm text-[var(--astral-silver)]">说清已经发生的事、谁参与其中，以及你想比较的做法。</p>
        {!embedded && <ButtonLink href="/app/new/intake?reality=continue" variant="horizon">沿用我的现实资料</ButtonLink>}
      </header>}

      <form onSubmit={event => { event.preventDefault(); void submit(); }} className="mt-5 space-y-5">
        {prepared ? <>
          {prepared.basis && <AccountBasisDetails basis={prepared.basis} />}
          {prepared.people.length ? <fieldset className="space-y-2" disabled={busy || frozenSelection}>
            <legend className="mb-3 text-sm text-[var(--astral-silver)]">本次参与者</legend>
            {prepared.people.map(person => <label key={person.id} className="flex min-h-11 items-center gap-3 border border-[var(--astral-hair)] px-3 py-2">
              <input type="checkbox" className="size-4 accent-[var(--astral-gold)]" disabled={person.status === "confirmed"} checked={selected.includes(person.id)} onChange={event => {
                const checked = event.target.checked;
                setSelected(current => checked ? [...current, person.id] : current.filter(id => id !== person.id));
              }} />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{person.display_name}{person.relationship_to_user ? <span className="block text-sm text-[var(--astral-ash)]">{person.relationship_to_user}</span> : null}</span>
              <EpistemicSigil state="hypothesis">{person.status === "confirmed" ? "已确认采用" : "待你确认"}</EpistemicSigil>
            </label>)}
          </fieldset> : <p className="text-sm text-[var(--astral-silver)]">目前只有本人。可以继续单人推演，也可以补充参与者。</p>}
          <label className="block">想在推演后比较的外部条件（选填）
            <input className={textarea} maxLength={240} disabled={busy || frozenSelection} value={fields.externalCondition ?? ""}
              placeholder="例如：项目排期暂定在下月" onChange={e => {setFields(current => ({...current, externalCondition:e.target.value})); setPlan(p=>({...p,paths:p.paths.map(path=>({...path,steps:path.steps.map(s=>({...s,whileCondition:undefined}))}))}));}} />
          </label>
          <ScenePlanFields plan={plan} change={setPlan} condition={fields.externalCondition?.trim()} people={prepared.people.filter(p=>selected.includes(p.id)).map(p=>p.display_name)}
            maxSteps={fields.timeWindow==="30_days"?3:6} disabled={busy||frozenSelection}/>
          {canApplyTiming && <fieldset disabled={busy || (frozenSelection && !timingUnavailable)} className="space-y-2">
            <label className="block"><input type="checkbox" checked={applyTiming} onChange={e=>setApplyTiming(e.target.checked)} /> 在没有指定行动的时段，用我的命理资料模拟「{plan.resources?.[0].label}」的分配节奏</label>
            <a className="underline" href="/app/symbolic-lens" target="_blank" rel="noopener noreferrer">查看命理资料与授权</a>
          </fieldset>}
          <fieldset disabled={busy || frozenSelection} className="space-y-2">
            <label className="block text-sm">补充人物称呼
              <TextInput value={manualName} maxLength={120} placeholder="填写此人在这件事里的称呼" onChange={event => setManualName(event.target.value)} />
            </label>
            <Button disabled={!manualName.trim()} onClick={() => {
              const person = namedParticipant(manualName.trim());
              if (prepared.people.some(item => item.display_name === person.display_name)) {
                setError("这个称呼已在列表里。如果是另一位，请加上姓名或代号。");
                return;
              }
              setPrepared({ ...prepared, people: [...prepared.people, person] });
              setSelected(current => [...current, person.id]);
              setManualName("");
              setError("");
            }}>添加到确认列表</Button>
          </fieldset>
          {selected.length > 25 && <p role="alert">每次最多确认 25 位参与者。</p>}
          <details><summary className="min-h-11 cursor-pointer py-2 text-sm text-[var(--astral-gold)]">查看这次要推演的问题</summary>
            <p className="mb-2 text-sm text-[var(--astral-silver)]">{fields.question}</p>
            {options.length ? <ol className="list-decimal space-y-1 pl-5 text-sm text-[var(--astral-silver)]">{options.map(option => <li key={option}>{option}</li>)}</ol> : <p className="text-sm text-[var(--astral-silver)]">先推演当前情况，再查看值得核对的条件。</p>}
          </details>
        </> : <>
          <fieldset className="space-y-4" disabled={busy}>
            <AstralOpticalInput label="你想回答的问题" minLength={8} maxLength={500} value={fields.question}
              onChange={event => update("question", event.target.value)} required />
            {evidenceRun ? <ImportEvidence runId={evidenceRun} onImport={text => {
              const combined = [fields.situationSummary.trim(), text].filter(Boolean).join("\n\n");
              if (combined.length > 3000) return false;
              update("situationSummary", combined);
              return true;
            }} /> : null}
            <label className="block text-sm">已经发生的事
              <textarea className={textarea} rows={4} minLength={20} maxLength={3000} value={fields.situationSummary} onChange={event => update("situationSummary", event.target.value)} required placeholder="写下时间、已确认的信息和关键限制。请用称呼代替真名。" />
            </label>
            <label className="block text-sm">涉及的人（选填）
              <TextInput className="mt-1 block w-full" maxLength={350} value={fields.peopleHint} onChange={event => update("peopleHint", event.target.value)} placeholder="多个称呼用顿号分隔，只有自己时可留空" />
            </label>
            <AstralHorizon value={fields.timeWindow} onChange={value => update("timeWindow", value)} />
            <details className="border-y border-[var(--astral-hair)]">
              <summary className="min-h-11 cursor-pointer py-2 text-sm">补充备选方案和行动边界</summary>
              <div className="grid gap-3 pb-4 sm:grid-cols-2">
                <label className="block text-sm">想比较的做法（最多 3 项，每行一项）<textarea className={textarea} rows={3} maxLength={800} value={fields.decisionOptions} onChange={event => update("decisionOptions", event.target.value)} /></label>
                <label className="block text-sm">顾虑或不能越过的限制<textarea className={textarea} rows={3} maxLength={800} value={fields.forbiddenActions} onChange={event => update("forbiddenActions", event.target.value)} /></label>
              </div>
            </details>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" checked={allowProvider} onChange={e=>{requests.current=undefined; setAllowProvider(e.target.checked);}} />
              允许用 DeepSeek 整理本次处境，并将需要核实的问题交给外部检索。
            </label>
            <label className="flex min-h-11 items-start gap-3 py-2 text-sm text-[var(--astral-silver)]">
              <input type="checkbox" className="mt-1 size-4 shrink-0 accent-[var(--astral-gold)] focus-visible:outline focus-visible:outline-2" checked={consent} required onChange={event => setConsent(event.target.checked)} />
              我同意将这次输入保存到我的账户，用于本次推演。
            </label>
          </fieldset>
        </>}

        {error ? <p role="alert" className="text-sm text-[var(--astral-crimson)]">{error}</p> : null}
        {status ? <p role="status" className="text-sm text-[var(--astral-silver)]">{status}</p> : null}
        <div className="flex flex-wrap items-center gap-2">
          <AstralDeductionButton type="submit" deducing={deducing} aria-busy={busy || undefined}
            disabled={busy || (prepared ? selected.length > 25 || Boolean(manualName.trim()) : !consent)}>
            {submitLabel}
          </AstralDeductionButton>
          {prepared && !frozenSelection ? <Button variant="horizon" disabled={busy} onClick={() => {
            requests.current = undefined;
            setManualName("");
            setPrepared(undefined);
            setSelected([]);
            setError("");
          }}>返回修改</Button> : null}
          {login ? <ButtonLink variant="horizon" href="/login?next=%2Fapp%2Fnew%2Fintake">重新登录</ButtonLink> : null}
        </div>
      </form>
    </AstralMasterCard>
  </Container>;
}
