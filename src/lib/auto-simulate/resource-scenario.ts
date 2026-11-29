import type { SceneResource } from "./scene-plan";
import { z } from "zod";
import type { DigitalLifeRules } from "@/lib/digital-life/model";
import type { SafeDigitalLifeContext } from "@/lib/formal-sandbox/model-context";
import { createEmptyRealityProfileDraft, realityProfileDraftSchema } from "@/lib/reality-profile/profile";
import { participantBasis, type AccountBasis } from "@/lib/reality-intake/account-basis";

export const scenarioSchema = z.object({
  available:z.number().finite().positive().max(1000000),
  applyTiming:z.boolean(),
  paths:z.array(z.object({person:z.string().trim().min(1).max(120),signal:z.enum(["negative","neutral","positive"]),hours:z.number().finite().positive()}).strict()).min(1).max(3),
}).strict().refine(s=>s.paths.every(p=>p.hours<=s.available) && new Set(s.paths.map(p=>p.person)).size===s.paths.length);
export type ResourceScenario = z.infer<typeof scenarioSchema>;
const label = "可支配工时";
const evidence = "本人提供的时间预算";
export async function saveScenarioInputs(fetcher:typeof fetch, seed:string, scenario?:ResourceScenario, condition?:string, resources:SceneResource[]=[]) {
  const url="/api/reality-profile?seed_id="+encodeURIComponent(seed);
  const response=await fetcher(url,{cache:"no-store"});
  if(!response.ok) return false;
  const raw=await response.json();
  const profile=raw.profile ? realityProfileDraftSchema.parse(raw.profile) : createEmptyRealityProfileDraft();
  let changed = false;
  if (scenario) {
    const key = "case-time";
    const prior = profile.worldInputs.resources.find(r => r.key === key);
    if (prior && (prior.available !== scenario.available || prior.label !== label || prior.unit !== "小时" || prior.minimum !== 0 || prior.usePerTick !== null)) return false;
    if (!prior) {
      profile.worldInputs.resources.push({key,label,resourceType:"time",minimum:0,maximum:scenario.available,available:scenario.available,
        unit:"小时",usePerTick:null,classification:"fact",evidenceSummary:evidence});
      changed = true;
    }
  }
  for (const declared of resources) {
    const matches = profile.worldInputs.resources.filter(r=>r.label===declared.label && r.unit===declared.unit);
    if (matches.length) {
      if (matches.length !== 1 || matches[0].available !== declared.available || matches[0].resourceType !== declared.resourceType) return false;
    } else {
      if (profile.worldInputs.resources.length >= 8) return false;
      let index=1;
      while (profile.worldInputs.resources.some(r=>r.key==="case-resource-"+index)) index++;
      profile.worldInputs.resources.push({...declared,key:"case-resource-"+index,minimum:0,maximum:declared.available,usePerTick:null,
        classification:"fact",evidenceSummary:"本人在本次推演中填写的可用数量"});
      changed=true;
    }
  }
  if (condition && !profile.externalVariables.some(field => field.value === condition && field.classification !== "unknown")) {
    const entry = { value: condition, classification: "assumption" as const, evidenceSummary: "本人在开始推演时填写的初始条件" };
    if (profile.externalVariables.length === 1 && profile.externalVariables[0].classification === "unknown") profile.externalVariables[0] = entry;
    else if (profile.externalVariables.length < 8) profile.externalVariables.push(entry);
    else return false;
    changed = true;
  }
  if (!changed) return true;
  const saved=await fetcher(url,{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify(profile)});
  return saved.ok;
}

export function reviewedResourceRules(context:SafeDigitalLifeContext, scenario:ResourceScenario, basis?:AccountBasis):DigitalLifeRules|null {
  if(!scenarioSchema.safeParse(scenario).success) return null;
  const core=context.agents.find(a=>a.role==="user_core");
  const variants=context.agents.filter(a=>a.role==="user_variant");
  const resources=context.resources.filter(r=>r.label===label && r.unit==="小时" && r.available===scenario.available);
  if(!core || resources.length!==1) return null;
  const actions:DigitalLifeRules["actions"]=[], strategies:DigitalLifeRules["strategies"]=[];
  for(const [index,path] of scenario.paths.entries()) {
    const self=index===0?core:variants[index-1];
    const matches=context.agents.filter(a=>a.label===path.person && (a.role==="npc" || a.role==="group"));
    if(!self || matches.length!==1) return null;
    const contact=matches[0];
    const relation=context.relationships.find(r=>(r.fromPersonKey===contact.key && r.toPersonKey===core.key)||(r.toPersonKey===contact.key && r.fromPersonKey===core.key));
    if(!relation) return null;
    const pathKey=index===0?"main":self.key;
    const common={pathKey,classification:"assumption" as const,confirmedForSimulation:true as const};
    if(index>0) strategies.push({participantKey:pathKey,label:`先与${path.person}核对工时`,confirmedForSimulation:true,evidenceSummary:"本人选择的平行做法"});
    const requestKey=`rule-${actions.length+1}`, responseKey=`rule-${actions.length+2}`;
    const source=participantBasis(basis,path.person);
    actions.push({...common,key:requestKey,actorKey:self.key,when:{kind:"at_tick",tickIndex:scenario.applyTiming?1:0},
      operation:{actionType:"request_information",targetPersonKey:contact.key,question:`核实${path.person}需要投入的时间`},
      evidenceSummary:source?`${source.references} · 本次核对的资料`:"本人选择核实这项时间需求"});
    actions.push({...common,key:responseKey,actorKey:contact.key,when:{kind:"after_rule",ruleKey:requestKey},
      operation:{actionType:"update_relation_signal",relationKey:relation.key,signal:path.signal},evidenceSummary:"本人选择的可见回应假设，现实回应仍需核实"});
    if(!scenario.applyTiming) actions.push({...common,key:`rule-${actions.length+1}`,actorKey:self.key,when:{kind:"after_rule",ruleKey:responseKey},
      operation:{actionType:"allocate_resource",resourceKey:resources[0].key,amount:path.hours},evidenceSummary:`本人选择模拟投入 ${path.hours} 小时`});
  }
  return {version:"digital-life-rules-v1",graphSnapshotId:context.graphSnapshotId,agentSnapshotId:context.agentSnapshotId,profileRevision:context.profileRevision,strategies,actions};
}
