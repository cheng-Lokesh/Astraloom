import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { expect, it } from "vitest";
import { createSimulationRequestKeys, launchAutoSimulation, namedParticipant, prepareAutoSimulation } from "./orchestrator";

// Opt in only against a disposable local stack. Each run uses fresh accounts.
it.runIf(process.env.ASTRALOOM_LOCAL_ACCOUNT_TEST === "1")("persists separate participants, observations and results across accounts and sessions", async () => {
  const liveProviders = process.env.ASTRALOOM_LIVE_PROVIDERS === "1";
  const origin = liveProviders ? "http://127.0.0.1:31832" : process.env.ASTRALOOM_FIXTURE_PROVIDERS === "1" ? "http://127.0.0.1:31831" : "http://127.0.0.1:31829";
  const url = "http://127.0.0.1:54321";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const password = crypto.randomUUID() + "Aa!";
  function session() {
    const jar = new Map<string, string>();
    const client = createServerClient(url, anon, {
      cookies: {
        getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
        setAll: rows => rows.forEach(({ name, value }) => value ? jar.set(name, value) : jar.delete(name)),
      }
    });
    let lastRunBody: Record<string,unknown> | undefined;
    const request: typeof fetch = async (path, init) => {
      if (path === "/api/sandbox/runs" && init?.method === "POST") lastRunBody=JSON.parse(String(init.body));
      const headers = new Headers(init?.headers);
      headers.set("cookie", Array.from(jar, ([key, value]) => key + "=" + value).join("; "));
      const response = await fetch(new URL(String(path), origin), { ...init, headers });
      if (!response.ok && path === "/api/sandbox/runs" && init?.method === "POST") {
        console.error("Run creation failed", response.status, (await response.clone().json()).error_code);
      }
      for (const cookie of response.headers.getSetCookie()) {
        const pair = cookie.split(";")[0];
        const split = pair.indexOf("=");
        jar.set(pair.slice(0, split), pair.slice(split + 1));
      }
      return response;
    };
    return { client, request, startBody:()=>lastRunBody, cookies: () => Array.from(jar, ([name,value]) => ({name,value,url:origin})) };
  }
  const fixtureProviders=process.env.ASTRALOOM_FIXTURE_PROVIDERS === "1";
  const records = [];
  for (const alias of ["甲", "乙"]) {
    const email = "qa-" + crypto.randomUUID() + "@example.test";
    const account = session();
    const signup = await account.client.auth.signUp({ email, password });
    expect(signup.error).toBeNull();
    if(alias==="乙"){
      const lens=await account.request("/api/symbolic-lens",{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({
        revision:0,idempotency_key:crypto.randomUUID(),operation:"replace_source",source:{birthDate:"1993-04-18",birthTime:"08:30"},
        consent:{storage:true,calculation:true,futureAttachment:false}})});
      const snapshot=await lens.json();
      expect(lens.ok,JSON.stringify(snapshot)).toBe(true);
      const active=await account.request("/api/symbolic-lens/future-attachment",{method:"PUT",headers:{"content-type":"application/json"},
        body:JSON.stringify({revision:snapshot.lens.revision,enabled:true,idempotency_key:crypto.randomUUID()})});
      expect(active.ok,await active.text()).toBe(true);
    }
    const climateIds: string[] = [];
    if (alias === "甲") {
      const postClimate = (path: string, payload: unknown) => account.request(path, {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(payload)});
      const setup = {submissionKey: crypto.randomUUID(), baseline:"目前每周能留出两个晚上学习", consent: true};
      for (let attempt = 0; attempt < 2; attempt++) {
        const response = await postClimate("/api/life-climate/setup", setup);
        expect(response.ok, await response.text()).toBe(true);
      }
      for (const horizon of ["1_year", "3_years", "5_years"]) {
        const response = await postClimate("/api/life-climate/runs", {idempotency_key:crypto.randomUUID(), profile_revision:1, horizon,
          changes:[{domain:"identity",entryIndex:0,startPeriod:1,newState:"先尝试承担培训工作",evidenceSummary:"本人想比较这一项假设"}]});
        const saved = await response.json();
        expect(response.status, JSON.stringify(saved)).toBe(201);
        climateIds.push(saved.run.id);
      }
    }
    const input = {
      question: liveProviders && alias === "乙" ? "我应该先查哪些关于混合办公与人员留任的已发表研究，再与主管核对排期？" : "接下来如何安排两个项目的工作？",
      situationSummary: alias === "甲" ? "我需要安排未来一个月的工作时间，并在下周之前敲定两个项目的时间表。" : "我需要和直属主管、项目主管分别商量，敲定未来一个月的工作时间表。" + (liveProviders ? "项目主管要我在讨论前查找关于混合办公与员工留任的论文，论文题目、发表来源和 DOI 都待查。" : ""),
      peopleHint: alias === "甲" ? "直属主管、项目主管" : "",
      timeWindow: alias === "甲" ? "30_days" as const : "90_days" as const,
      ...(alias === "甲" ? {resourceScenario:{available:8,applyTiming:false,paths:[
        {person:"直属主管",signal:"positive" as const,hours:4},{person:"项目主管",signal:"neutral" as const,hours:2}]}} : {resourceScenario:{available:8,applyTiming:true,paths:[{person:"项目主管",signal:"negative" as const,hours:8}]}}),
      externalCondition: "项目排期待定" + alias,
      privacyAccepted: true,
      allowProvider:(fixtureProviders || liveProviders) && alias === "乙",
    };
    const keys = createSimulationRequestKeys();
    const prepared = await prepareAutoSimulation(input, keys, undefined, account.request);
    if (!prepared.ok) throw new Error(prepared.message);
    const confirmedNames = ["直属主管", "项目主管", "协调员" + alias];
    const expectedNames = confirmedNames.slice(0,2).sort();
    expect(prepared.data.people.map(p => p.display_name).sort()).toEqual(liveProviders ? expect.arrayContaining(expectedNames) : expectedNames);
    // Extracted candidates must already have separate database identities.
    expect(prepared.data.people.filter(p => expectedNames.includes(p.display_name)).every(p => !p.id.startsWith("draft:"))).toBe(true);
    prepared.data.people.push(namedParticipant(confirmedNames[2]));
    const selected = prepared.data.people.filter(person => confirmedNames.includes(person.display_name) && (alias === "甲" || person.display_name !== "直属主管"));
    const started = await launchAutoSimulation(input, prepared.data, selected.map(p => p.id), keys, undefined, account.request);
    if (!started.ok) throw new Error(started.message);
    const run = started.data.runId;
    const people = await (await account.request("/api/key-people?seed_id=" + prepared.data.seedId)).json();
    const confirmed = people.people.filter((p: { status: string }) => p.status === "confirmed");
    expect(confirmed.map((p: { display_name: string }) => p.display_name).sort())
      .toEqual(selected.map(person => person.display_name).sort());
    const resultPath = "/api/sandbox/runs/" + run + "/result";
    const checkinPath = "/api/workspace/reality-checkin?run_id=" + run;
    const result = await (await account.request(resultPath)).json();
    if(input.allowProvider){
      expect(result.projection.accountBasis).toMatchObject({mode:"external",aiUsed:true,externalUsed:true});
      if (liveProviders) expect(result.projection.accountBasis.items).toEqual(expect.arrayContaining([expect.objectContaining({kind:"external",url:expect.stringMatching(/^https:\/\//)})]));
      else expect(result.projection.accountBasis.items).toEqual(expect.arrayContaining([
        expect.objectContaining({kind:"extracted",participant:"项目主管"}),
        expect.objectContaining({kind:"external",url:"https://public.example.org/project-schedule"})]));
    } else expect(result.projection.accountBasis).toMatchObject({mode:"manual",aiUsed:false,externalUsed:false});
    expect(result.projection.accountBasis.items.length).toBeGreaterThan(0);
    if(alias==="甲") {
      expect(result.projection.strategyPaths.length).toBe(1);
      const alternate=result.projection.strategyPaths[0].projection;
      for(const [path,expectedHours] of [[result.projection,4],[alternate,2]] as const){
        for(const sample of path.timeline.samples) {
          expect(sample.ticks.map((tick:{event:{kind:string}})=>tick.event.kind)).toEqual(["information_request","relationship_response","resource"]);
          const allocation=sample.ticks[2].event.changes[0];
          expect(allocation).toMatchObject({kind:"resource",before:8,after:8-expectedHours,unit:"小时"});
        }
      }
    }
    expect(result.projection.steps.length).toBeGreaterThan(0);
    const whatIfPath = "/api/sandbox/runs/" + run + "/what-if";
    const options = await (await account.request(whatIfPath)).json();
    expect(options.options).toContainEqual(expect.objectContaining({key: "external-variable-1", value: input.externalCondition}));
    const experiment = { requestId: crypto.randomUUID(), change: {variableKey: "external-variable-1", value: "项目排期已定", confirmedForSimulation: true} };
    const postExperiment = (payload: unknown) => account.request(whatIfPath, {method: "POST", headers: {"content-type":"application/json"}, body: JSON.stringify(payload)});
    const savedExperiment = await postExperiment(experiment);
    const receiptBody = await savedExperiment.json();
    expect(savedExperiment.status, JSON.stringify(receiptBody)).toBe(200);
    expect(receiptBody.experiment.summary.samples).toHaveLength(3);
    expect((await (await postExperiment(experiment)).json()).experiment).toEqual(receiptBody.experiment);
    expect((await postExperiment({...experiment, change:{...experiment.change,value:"另一种条件"}})).status).toBe(409);
    expect((await postExperiment({...experiment, ownerId:crypto.randomUUID()})).status).toBe(422);
    const outcomes = await (await account.request(checkinPath)).json();
    const target = outcomes.outcomes.targets[0];
    const note = "已完成本次项目进度核对，记录人" + alias;
    const body = JSON.stringify({
      target_key: target.key,
      observed: "uncertain",
      observations: target.canRecordTypedObservation ? target.conditions.map((c: { key: string }) => ({ key: c.key, value: null })) : [],
      evidence_summary: note,
      uncertainty: "medium",
      confirmed_user_observation: true,
      idempotency_key: crypto.randomUUID(),
    });
    const runs = [run];
    if(alias==="乙") {
      expect(result.projection.defaultPlanning.frozenHypothesis.status).toBe("active");
      const original=account.startBody()!;
      const without=await account.request("/api/sandbox/runs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({
        ...original,idempotency_key:crypto.randomUUID(),default_planning:{...original.default_planning as object,fusion:{enabled:false,confirmedForSimulation:false}}})});
      const alternate=await without.json();
      expect(without.status,JSON.stringify(alternate)).toBe(201);
      const plain=await (await account.request("/api/sandbox/runs/"+alternate.run.id+"/result")).json();
      expect(plain.projection.defaultPlanning.frozenHypothesis.status).toBe("off");
      const firstAmounts=(projection:typeof plain.projection)=>projection.defaultPlanning.trace
        .filter((entry:{tickNumber:number;status:string})=>entry.tickNumber===1 && entry.status==="selected")
        .map((entry:{actualAmount:number})=>entry.actualAmount);
      expect(firstAmounts(result.projection)).toHaveLength(3);
      expect(firstAmounts(result.projection)[0]).toBeLessThan(firstAmounts(plain.projection)[0]);
      expect(plain.projection.accountBasis).toEqual(result.projection.accountBasis);
      runs.unshift(alternate.run.id);
    }
    if (alias === "甲" && process.env.ASTRALOOM_REAL_OBSERVATION_CLOCK === "1") {
      const originalBody = account.startBody()!;
      const responseCondition = target.conditions.find((c:{kind:string;measurement:string})=>c.kind==="update_relation_signal" && c.measurement==="operation");
      expect(target.correctionAllowed, JSON.stringify(target)).toBe(true);
      const start = Date.parse(target.observationWindow.startAt);
      while (Date.now()<start+100) await new Promise(resolve=>setTimeout(resolve,Math.min(20_000,start+100-Date.now())));
      const at = new Date().toISOString();
      const correctionInput = {...JSON.parse(body),observations:target.conditions.map((c:{key:string;expectedValue:unknown;requiresTime:boolean})=>({
        key:c.key,value:c.key===responseCondition.key?"negative":c.expectedValue,...(c.requiresTime?{occurred_at:at}:{})})),
        correction:{rule_key:responseCondition.ruleKey,confirmed_for_next_run:true},idempotency_key:crypto.randomUUID()};
      const corrected=await account.request(checkinPath,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(correctionInput)});
      expect(corrected.status,await corrected.text()).toBe(201);
      const context=await (await account.request("/api/sandbox/calibration-context?graph_id="+originalBody.graph_snapshot_id)).json();
      const choice=context.context.corrections.find((c:{status:string})=>c.status==="eligible");
      expect(choice).toBeTruthy();
      const second=await account.request("/api/sandbox/runs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({
        ...originalBody,idempotency_key:crypto.randomUUID(),outcome_calibration:{version:1,confirmed:true,correction_keys:[choice.key]}})});
      const receipt=await second.json();
      expect(second.status,JSON.stringify(receipt)).toBe(201);
      runs.unshift(receipt.run.id);
      const revised=await (await account.request("/api/sandbox/runs/"+receipt.run.id+"/result")).json();
      expect(revised.projection.usedCorrections).toMatchObject({status:"recorded",items:[{
        previousValue:"positive",nextValue:"negative",samples:Array.from({length:3},()=>({status:"executed"}))
      }]});
      const relationValues=(projection:typeof revised.projection)=>projection.timeline.samples.map(
        (sample:{ticks:Array<{event?:{changes:Array<{kind:string;after:unknown}>}}>})=>
          sample.ticks.flatMap(tick=>tick.event?.changes.filter(change=>change.kind==="relationship").map(change=>change.after)??[]));
      expect(relationValues(result.projection)).toEqual([["positive"],["positive"],["positive"]]);
      expect(relationValues(revised.projection)).toEqual([["negative"],["negative"],["negative"]]);
      expect((await (await account.request(resultPath)).json()).projection).toEqual(result.projection);
    }
    const write = { method: "POST", headers: { "content-type": "application/json" }, body };
    const receipt = await account.request(checkinPath, write);
    expect(receipt.status, await receipt.text()).toBe(201);
    expect((await account.client.auth.signOut()).error).toBeNull();
    expect((await account.request(resultPath)).status).toBe(401);
    const next = session();
    const signin = await next.client.auth.signInWithOtp({email, options: { shouldCreateUser: false }});
    expect(signin.error).toBeNull();
    const inbox = "http://127.0.0.1:54324/api/v1";
    const findMail = async () => {
      const list = await (await fetch(inbox + "/search?query=" + encodeURIComponent("to:" + email))).json();
      return list.messages?.[0]?.ID as string | undefined;
    };
    await expect.poll(findMail, {timeout: 15000}).toBeTruthy();
    const emailId = await findMail();
    const mail = await (await fetch(inbox + "/message/" + emailId)).json();
    const href = mail.HTML.match(/href="([^"]*\/auth\/v1\/verify[^"]*)"/i)?.[1]?.replaceAll("&amp;", "&");
    if (!href || !["127.0.0.1","localhost"].includes(new URL(href).hostname)) throw new Error("Local sign-in email missing");
    const verify = await fetch(href, {redirect:"manual"});
    const code = new URL(verify.headers.get("location")!).searchParams.get("code");
    if (!code) throw new Error("Local sign-in did not return an authorization code");
    const callback = await next.request("/auth/callback?code=" + encodeURIComponent(code), {redirect:"manual"});
    expect(callback.headers.get("location")).not.toContain("/login");
    expect(callback.status).toBe(307);
    expect((await (await next.request(resultPath)).json()).projection).toEqual(result.projection);
    expect((await (await next.request(checkinPath)).json()).outcomes.history).toEqual(expect.arrayContaining([expect.objectContaining({ evidenceSummary: note })]));
    expect((await (await next.request(whatIfPath)).json()).history).toEqual([receiptBody.experiment]);
    if (alias === "乙" && process.env.ASTRALOOM_BROWSER_ACCOUNT_TEST === "1") {
      const { chromium } = await import("playwright");
      const browser = await chromium.launch({ executablePath: process.env.CODEX_BROWSER_EXECUTABLE });
      try {
        const context = await browser.newContext({ viewport: {width:390,height:844} });
        await context.addCookies(next.cookies());
        const page = await context.newPage();
        await page.goto(origin + "/app/compare?run_id=" + run);
        const submit = page.getByRole("button", {name:"比较两种条件"});
        await page.getByLabel("假设条件变成").fill("团队确认可提前一周");
        expect(await submit.isEnabled()).toBe(false);
        await page.getByRole("checkbox", {name:/这只是本次模拟的假设/}).check();
        await submit.click();
        const result = page.getByRole("heading", {name:/团队确认可提前一周/});
        await result.waitFor();
        await page.reload();
        await result.waitFor();
      } finally { await browser.close(); }
    }
    for (const id of climateIds) expect((await next.request("/api/life-climate/runs?run_id=" + id)).status).toBe(200);
    records.push({ next, resultPath, checkinPath, write, run, runs, climateIds, owner:signup.data.user!.id });
  }
  for (const [index, mine] of records.entries()) {
    const other = records[1 - index];
    const foreignExperiment = "/api/sandbox/runs/" + other.run + "/what-if";
    expect((await mine.next.request(foreignExperiment)).status).toBe(404);
    expect((await mine.next.request(foreignExperiment, other.write)).status).toBe(404);
    const foreignRows = await mine.next.client.from("what_if_experiments").select("id").eq("run_id",other.run);
    expect(foreignRows.error).toBeNull();
    expect(foreignRows.data).toEqual([]);
    for (const id of other.climateIds) expect((await mine.next.request("/api/life-climate/runs?run_id="+id)).status).toBe(404);
    expect((await mine.next.request(other.resultPath)).status).toBe(404);
    expect((await mine.next.request(other.checkinPath)).status).toBe(404);
    expect((await mine.next.request(other.checkinPath, other.write)).status).toBe(404);
    const history = await (await mine.next.request("/api/sandbox/runs")).json();
    expect(history.items.map((item: { id: string }) => item.id)).toEqual(mine.runs);
  }
  // Both accounts above were created for this test. Erase only the first one.
  const erase = {method: "DELETE", headers: {"content-type":"application/json", origin},
    body: JSON.stringify({confirmation:"DELETE MY ACCOUNT"})};
  expect((await session().request("/api/privacy/account", erase)).status).toBe(401);
  const removed = await records[0].next.request("/api/privacy/account", erase);
  expect(removed.status, await removed.text()).toBe(200);
  expect((await records[0].next.request(records[0].resultPath)).status).toBe(401);
  expect((await records[1].next.request(records[1].resultPath)).status).toBe(200);
  const inspector=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false}});
  for(const table of ["what_if_experiments","seed_contexts","account_reality_basis","life_climate_runs","formal_outcome_observations","simulations","consent_events"]){
    const remaining=await inspector.from(table).select("user_id",{count:"exact",head:true}).eq("user_id",records[0].owner);
    expect(remaining.error).toBeNull();
    expect(remaining.count,table).toBe(0);
  }
}, process.env.ASTRALOOM_REAL_OBSERVATION_CLOCK === "1" ? 480000 : 120000);
