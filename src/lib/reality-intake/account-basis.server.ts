import {POST as extract} from "@/app/api/reality-intake/route";
import {POST as search} from "@/app/api/reality-search/route";
import {getServiceRoleSupabaseClient} from "@/lib/supabase/service-role.server";
import {verifySafety} from "@/lib/safety/safety-verifier";
import type {SeedContextDraft} from "@/types/seed-context";
import {runRealityIntakeFlow} from "./run-reality-intake-flow";
import {buildAccountBasis,accountBasisSchema} from "./account-basis";

export async function freezeAccountBasis(seedId:string, owner:string, draft:SeedContextDraft, allowProvider:boolean) {
  const storage=getServiceRoleSupabaseClient();
  if(!storage) throw new Error("basis_unavailable");
  const read=()=>storage.from("account_reality_basis").select("snapshot").eq("seed_id",seedId).eq("user_id",owner).maybeSingle();
  const prior=await read();
  if(prior.error) throw new Error("basis_unavailable");
  if(prior.data) return accountBasisSchema.parse(prior.data.snapshot);
  const safety=verifySafety({seedContext:draft}).safetyLevel;
  const intake=allowProvider && (safety==="safe" || safety==="caution") ? await runRealityIntakeFlow({
    seedContext:{...draft,id:seedId}, manualRealitySources:[], locale:draft.locale==="en"?"en":"zh",
    fetcher:async (path,init)=>{
      const request=new Request("http://internal.local"+String(path),init);
      if(path==="/api/reality-intake") return extract(request);
      if(path==="/api/reality-search") return search(request);
      throw new Error("unsupported_intake_operation");
    },
  }):undefined;
  const snapshot=buildAccountBasis(draft.situationSummary,intake,allowProvider);
  const saved=await storage.from("account_reality_basis").insert({seed_id:seedId,user_id:owner,snapshot});
  if(!saved.error) return snapshot;
  if(saved.error.code==="23505") {
    const winner=await read();
    if(!winner.error && winner.data) return accountBasisSchema.parse(winner.data.snapshot);
  }
  throw new Error("basis_unavailable");
}
