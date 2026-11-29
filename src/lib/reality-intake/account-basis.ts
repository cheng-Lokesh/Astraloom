import {z} from "zod";
import type {RealityIntakeDraft} from "@/types/reality-intake";

const itemSchema = z.object({
  key:z.string().regex(/^basis-[1-9]\d*$/),
  kind:z.enum(["reported","interpretation","unknown","extracted","external"]),
  text:z.string().min(1).max(500),
  source:z.string().max(300),
  scope:z.string().max(240).optional(),
  participant:z.string().min(1).max(120).optional(),
  url:z.string().url().regex(/^https?:\/\//).max(2000).optional(),
}).strict();
export const accountBasisSchema = z.object({
  version:z.literal(1), mode:z.enum(["manual","ai","external"]), aiUsed:z.boolean(),
  externalRequested:z.boolean(), externalUsed:z.boolean(), proposedActions:z.array(z.string().min(1).max(100)).max(3).optional(), items:z.array(itemSchema).max(40),
}).strict();
export type AccountBasis = z.infer<typeof accountBasisSchema>;

export function buildAccountBasis(raw:string, intake:RealityIntakeDraft | undefined, externalRequested:boolean):AccountBasis {
  const items:AccountBasis["items"] = [];
  function add(kind:AccountBasis["items"][number]["kind"], content:string, source:string, url?:string, scope?:string, participant?:string) {
    const text = content.trim().slice(0,500);
    if (!text || items.length >= 40) return;
    items.push({key:`basis-${items.length+1}`,kind,text,source:source.slice(0,300),...(url ? {url}: {}),...(scope ? {scope:scope.slice(0,240)} : {}),...(participant ? {participant} : {})});
  }
  for (const sentence of raw.split(/[。；;！？\n]+/).filter(s=>s.trim()).slice(0,18)) {
    const kind = /不确定|未知|尚未|还没|不清楚|待核实|unknown|unclear|not yet/i.test(sentence) ? "unknown"
      : /我觉得|我认为|我猜|我担心|可能|I think|I suspect/i.test(sentence) ? "interpretation" : "reported";
    add(kind,sentence,"用户提交的处境");
  }
  const reportedCount = items.length;
  if (externalRequested && intake?.llmStatus?.succeeded && intake.llmExtraction) {
    for (const node of intake.llmExtraction.groundedRealityNodes.slice(0,8)) {
      const quote = node.sourceText.trim();
      if (!quote || !raw.includes(quote)) continue;
      const label = node.label?.trim();
      const person = node.nodeType==="person" && label && label.length<=120 && quote.includes(label) ? label : undefined;
      add("extracted",node.roleInSituation,quote,undefined,undefined,person);
    }
    for (const issue of intake.llmExtraction.missingInfo.slice(0,5)) add("unknown",issue.missingField,issue.whyItMatters);
  }
  const proposedActions = externalRequested && intake?.llmStatus?.succeeded ? intake.llmExtraction?.proposedActions ?? [] : [];
  const aiUsed = items.length > reportedCount || proposedActions.length > 0;
  const beforeExternal = items.length;
  for (const source of (intake?.externalSources ?? []).slice(0,8)) {
    if (!externalRequested || !source.url || !/^https?:\/\//.test(source.url) || source.url.length>2000 || !URL.canParse(source.url)) continue;
    add("external",source.summary,source.title,source.url,source.limitations.join("；") || "用于了解公开环境，仍需核实对本人处境的适用性");
  }
  const externalUsed = items.length > beforeExternal;
  return accountBasisSchema.parse({version:1,mode:externalUsed?"external":aiUsed?"ai":"manual",aiUsed,externalRequested,externalUsed,items,...(proposedActions.length ? {proposedActions} : {})});
}

// Each rule can cite only material mentioning this confirmed participant. Public
// context and AI extractions guide a question, never prescribe a person's answer.
export function participantBasis(basis:AccountBasis | undefined, person:string) {
  const relevant = (basis?.items ?? []).filter(item =>
    item.text.includes(person) || (item.kind==="extracted" && item.source.includes(person)));
  const evidence = (["extracted","reported","external"] as const)
    .flatMap(kind=>relevant.filter(item=>item.kind===kind).slice(0,1));
  if (!evidence.length) return undefined;
  return {
    questionContext:evidence[0].text,
    references:evidence.map(item=>item.key).join("、"),
  };
}
