"use client";

import { AccountBasisDetails } from "@/components/formal-sandbox/account-basis-details";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { AstralDeductionButton, AstralHorizon, AstralMasterCard, AstralOpticalInput } from "@/components/astraloom/launch-controls";
import { ImportEvidence } from "@/components/decision-workspace/import-evidence";
import { Button, ButtonLink, EpistemicSigil, TextInput } from "@/components/ui-foundation";
import type {ResourceScenario} from "@/lib/auto-simulate/resource-scenario";
import { createSimulationRequestKeys, launchAutoSimulation, namedParticipant, prepareAutoSimulation, simulationOptions, type AutoSimulateInput } from "@/lib/auto-simulate/orchestrator";

export type PresetKey = "career" | "collab" | "relationship";

const PRESETS: Record<
  PresetKey,
  {
    label: string;
    question: string;
    situationSummary: string;
    decisionOptions: string;
    worries: string;
  }
> = {
  career: {
    label: "职场跳槽 vs 留任晋升",
    question: "我应该接受外部涨薪 25% 的新 Offer，还是留下来等年底承诺的晋升？",
    situationSummary:
      "目前我拿到一家新公司的 Offer，薪资比现在高 25%，对方希望下周三前答复。现任直属主管口头表示支持我年底晋升，但还没给出书面时间表；团队里一位资深同事透露今年晋升名额可能缩减。家人比较看重工作与生活平衡，担心新公司初期加班太多。",
    decisionOptions: "方案 A：直接接受新 Offer；方案 B：拿 Offer 和主管谈明确的书面晋升承诺；方案 C：向双方争取多一周考虑时间",
    worries: "担心留下来晋升落空，也担心跳槽后新环境压力过大、试用期不稳定。",
  },
  collab: {
    label: "关键项目合作与资源谈判",
    question: "怎么向老板和合作方争取更多预算，同时避免项目延期或关系僵化？",
    situationSummary:
      "我负责的跨部门项目还有 6 周上线，但研发资源被临时抽调了一半。合作部门负责人希望按原定范围交付，老板关注的是按期上线。如果硬扛范围，团队质量会出问题；如果直接砍需求，合作方可能会有意见。",
    decisionOptions: "方案 A：提出分两期上线，先保核心功能；方案 B：正式申请补充人手或延期 3 周",
    worries: "担心合作方觉得我们在推责，或者老板认为我统筹能力不足。",
  },
  relationship: {
    label: "重要关系 / 关键沟通",
    question: "这次关于未来计划的分歧，我应该直接摊牌表达底线，还是先缓一缓分步沟通？",
    situationSummary:
      "最近和伴侣在明年是否换城市发展上意见不一致。对方希望留在当前城市离家人更近，而我这边有一个难得的跨城发展机会，需要在一个月内决定。之前提过一次，气氛有点僵，两人都没把真实顾虑说完。",
    decisionOptions: "方案 A：约一次安静长谈，把各自底线和可行折中方案摆出来；方案 B：先提出异地试行半年的过渡方案",
    worries: "担心沟通太急引发争吵，也担心拖着不谈错失机会窗口。",
  },
};

type Fields = Omit<AutoSimulateInput, "privacyAccepted">;
type Prepared = Extract<Awaited<ReturnType<typeof prepareAutoSimulation>>, { ok: true }>["data"];

function initialFields(preset: PresetKey | undefined, initialQuestion: string, timeWindow: Fields["timeWindow"]): Fields {
  const template = preset ? PRESETS[preset] : undefined;
  return {
    question: initialQuestion || template?.question || "",
    situationSummary: template?.situationSummary ?? "",
    timeWindow,
    decisionOptions: template?.decisionOptions ?? "",
    worries: template?.worries ?? "",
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
  embedded = false, preset, initialQuestion = "", initialTimeWindow = "90_days", onBusyChange, evidenceRun,
}: {
  embedded?: boolean;
  preset?: PresetKey;
  initialQuestion?: string;
  initialTimeWindow?: Fields["timeWindow"];
  onBusyChange?: (busy: boolean) => void;
  evidenceRun?: string;
}) {
  const router = useRouter();
  const [fields, setFields] = useState(() => initialFields(preset, initialQuestion, initialTimeWindow));
  const [compareTime,setCompareTime] = useState(false);
  const [availableHours,setAvailableHours] = useState("");
  const [timingUnavailable,setTimingUnavailable] = useState(false);
  const [applyTiming,setApplyTiming] = useState(false);
  const [responses,setResponses] = useState<Record<string,{signal:"positive"|"neutral"|"negative";hours:string}>>({});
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
          setPrepared(response.data);
          setSelected(response.data.people.filter(person => person.status === "confirmed").map(person => person.id));
        } else {
          setError(response.message);
          setLogin(response.code === "unauthenticated");
        }
        return;
      }
      let resourceScenario:ResourceScenario | undefined;
      if(compareTime) {
        const included=prepared.people.filter(p=>selected.includes(p.id) && responses[p.id]);
        const available=Number(availableHours);
        if(!Number.isFinite(available) || available<=0 || available>1000000 || included.length<1 || included.length>3
          || included.some(p=>!applyTiming && !(Number(responses[p.id].hours)>0 && Number(responses[p.id].hours)<=available))) {
          setError("请确认可用工时，并为一至三位已选人物填写要比较的回应假设和投入。");
          return;
        }
        resourceScenario={available,applyTiming,paths:included.map(p=>({person:p.display_name,
          signal:responses[p.id].signal,hours:applyTiming?available:Number(responses[p.id].hours)}))};
      }
      setTimingUnavailable(false);
      setFrozenSelection(true);
      setStatus("正在保存你确认的人物…");
      const response = await launchAutoSimulation({...input,resourceScenario}, prepared, selected, keys, setStatus, request);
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
        <h2 tabIndex={-1} ref={reviewHeading} className="astral-ink-moonlight text-2xl [font-family:var(--font-display)]">确认这次推演涉及的人</h2>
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
          </fieldset> : <p className="text-sm text-[var(--astral-silver)]">暂时没有识别到参与者，请在下方补充。</p>}
          <label className="block">想在推演后比较的外部条件（选填）
            <input className={textarea} maxLength={240} disabled={busy || frozenSelection} value={fields.externalCondition ?? ""}
              placeholder="例如：项目排期暂定在下月" onChange={e => setFields(current => ({...current, externalCondition:e.target.value}))} />
          </label>
          <fieldset disabled={busy || (frozenSelection && !timingUnavailable)} className="space-y-2">
            <label><input type="checkbox" disabled={frozenSelection} checked={compareTime} onChange={e=>setCompareTime(e.target.checked)} /> 比较这些人物对同一份工时的要求</label>
            {compareTime && <div className="space-y-3">
              <label className="block">本阶段实际可支配的小时数<input type="number" min="0.01" step="any" className={textarea} max={1000000} disabled={frozenSelection} value={availableHours} onChange={e=>setAvailableHours(e.target.value)} /></label>
              <label className="block"><input type="checkbox" checked={applyTiming} onChange={e=>setApplyTiming(e.target.checked)} /> 本轮授权使用已保存的命理时间视角，在工时预算内模拟节奏</label>
              <a className="underline" href="/app/symbolic-lens" target="_blank" rel="noopener noreferrer">在新标签页查看命理资料与授权</a>
              {prepared.people.filter(p=>selected.includes(p.id)).map(p=><div key={p.id}>
                <label>{p.display_name}的可见回应假设
                  <select disabled={frozenSelection} value={responses[p.id]?.signal ?? ""} onChange={e=>{
                    const signal=e.target.value as "positive"|"neutral"|"negative"|"";
                    setResponses(old=>{const next={...old};if(signal)next[p.id]={signal,hours:old[p.id]?.hours??""};else delete next[p.id];return next;});
                  }}>
                    <option value="">暂不假设</option><option value="positive">表示支持</option><option value="neutral">未表态</option><option value="negative">表示反对</option>
                  </select>
                </label>
                {responses[p.id] && !applyTiming && <label className="block">核实后拟投入的小时数<input type="number" step="any" min="0.01" max={availableHours} className={textarea} value={responses[p.id].hours}
                  onChange={e=>{const hours=e.target.value;setResponses(old=>({...old,[p.id]:{...old[p.id],hours}}));}} /></label>}
              </div>)}
            </div>}
          </fieldset>
          <fieldset disabled={busy || frozenSelection} className="space-y-2">
            <label className="block text-sm">补充人物称呼
              <TextInput value={manualName} maxLength={120} placeholder="例如，项目主管李老师" onChange={event => setManualName(event.target.value)} />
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
              <TextInput className="mt-1 block w-full" maxLength={350} value={fields.peopleHint} onChange={event => update("peopleHint", event.target.value)} placeholder="多个称呼用顿号分隔，例如直属主管王老师、项目主管李老师" />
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
            disabled={busy || (prepared ? !selected.length || selected.length > 25 || Boolean(manualName.trim()) : !consent)}>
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
