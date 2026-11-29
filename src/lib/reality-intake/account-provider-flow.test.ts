import { afterEach, expect, it, vi } from "vitest";
import { POST as extract } from "@/app/api/reality-intake/route";
import { POST as search } from "@/app/api/reality-search/route";
import { buildV1Seed } from "@/test/v1-fixtures";
import { buildAccountBasis } from "./account-basis";
import { runRealityIntakeFlow } from "./run-reality-intake-flow";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it.each([true,false])("records only the evidence actually returned by the configured providers (available=%s)",async available=>{
  vi.stubEnv("LLM_ENABLED","true");
  vi.stubEnv("DEEPSEEK_API_KEY","local-test");
  vi.stubEnv("DEEPSEEK_BASE_URL","https://model.example.test");
  vi.stubEnv("REALITY_SEARCH_ENABLED","true");
  vi.stubEnv("REALITY_SEARCH_PROVIDER","generic_http_search");
  vi.stubEnv("REALITY_SEARCH_ENDPOINT","https://search.example.test");
  const text="项目主管周三有会议";
  const seed=buildV1Seed({situationSummary:text,decisionOptions:"先核对会议时间"});
  const requests:string[]=[];
  vi.stubGlobal("fetch",async(url:string)=>{
    requests.push(url);
    if(!available) return new Response(null,{status:503});
    if(url.endsWith("/chat/completions")){
      const extraction={proposedActions:["先核对会议时间","给一名未提到的招聘者写信"],groundedRealityNodes:[{label:"项目主管",nodeType:"person",sourceText:text,roleInSituation:"需要确认项目主管的时间"}],
        externalInfoNeeded:true,searchQuestions:[{question:"查找公开会议安排",expectedSourceType:"company"}]};
      return Response.json({choices:[{message:{content:JSON.stringify(extraction)}}]});
    }
    return Response.json({results:[{title:"公开会议",summary:"本周会议安排",url:"https://public.example.org/schedule",limitations:["只适用于本周"]}]});
  });
  const intake=await runRealityIntakeFlow({seedContext:seed,manualRealitySources:[],locale:"zh",fetcher:(path,init)=>{
    const request=new Request("https://app.example.test"+path,init);
    return path==="/api/reality-intake"?extract(request):search(request);
  }});
  const result=buildAccountBasis(text,intake,true);
  expect(requests).toHaveLength(available?2:1);
  expect(result).toMatchObject({mode:available?"external":"manual",aiUsed:available,externalUsed:available});
  expect(result.proposedActions).toEqual(available ? ["先核对会议时间"] : undefined);
  if(available) expect(result.items).toEqual(expect.arrayContaining([expect.objectContaining({kind:"extracted",source:text}),expect.objectContaining({kind:"external",scope:"只适用于本周"})]));
});
