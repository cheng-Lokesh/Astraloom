import {expect,it} from "vitest";
import type {RealityIntakeDraft} from "@/types/reality-intake";
import {buildAccountBasis,participantBasis} from "./account-basis";

it("preserves the user's wording, distinguishes uncertainty and binds contacts to their own evidence", () => {
  const basis = buildAccountBasis("直属主管要求周五交付。项目主管希望周三支援；支援时长尚未确定。", undefined, false);
  expect(basis.mode).toBe("manual");
  expect(basis.items.map(item => [item.kind,item.text])).toEqual([
    ["reported","直属主管要求周五交付"],["reported","项目主管希望周三支援"],["unknown","支援时长尚未确定"],
  ]);
  expect(basis.items.map(item => item.key)).toEqual(["basis-1","basis-2","basis-3"]);
});

it("keeps only anchored extractions, cites public scope, and uses only sources linked to a participant",()=>{
  const publicSource={url:"https://example.org/schedule",title:"公开安排",summary:"项目主管参加公开活动",limitations:["仅适用于本月"]};
  const intake={llmStatus:{succeeded:true},llmExtraction:{groundedRealityNodes:[
    {sourceText:"项目主管在周三有安排",roleInSituation:"需向项目主管核实可用时间"},
    {sourceText:"未提交的材料",roleInSituation:"无依据的人物判断"}],missingInfo:[]},externalSources:[publicSource]} as unknown as RealityIntakeDraft;
  const raw="项目主管在周三有安排。另一位主管可能有空。";
  const basis=buildAccountBasis(raw,intake,true);
  expect(basis).toMatchObject({mode:"external",aiUsed:true,externalUsed:true});
  expect(basis.items.at(-1)).toMatchObject({url:publicSource.url,scope:"仅适用于本月"});
  expect(participantBasis(basis,"项目主管")).toEqual({questionContext:"需向项目主管核实可用时间",references:"basis-3、basis-1、basis-4"});
  expect(participantBasis(basis,"另一位主管")).toBeUndefined();
  expect(buildAccountBasis(raw,intake,false)).toMatchObject({mode:"manual",aiUsed:false,externalUsed:false});
});
