import type { SandboxOverview } from "@/lib/sandbox-overview/overview.server";
import type { FormalGraphState } from "@/lib/graph/formal-graph-client";
import { GraphEvidenceSummary } from "@/components/formal-sandbox/graph-evidence-summary";
import type { RelationMapModel } from "./formal-relation-map";

const kinds = { user_core: "本人", user_variant: "平行自我", npc: "已确认人物" };
const relationships = { participant:"本次处境的参与者", professional: "工作关系", personal: "个人关系", family: "家庭关系", support: "支持关系", competitive: "竞争关系" };
const weights: Record<string, string> = { trust: "信任", hostility: "敌意", dependency: "依赖", attraction: "吸引", competition: "竞争", information_gap: "信息缺口", resource_control: "资源控制", emotional_debt: "情绪负担" };

export function overviewRelationMap(overview: SandboxOverview): RelationMapModel {
  const keys = new Set(overview.people.items.map(item => item.key));
  return {
    nodes: overview.people.items.map(item => ({ key: item.key, label: item.label, kind: kinds[item.kind], description: item.relationship })),
    edges: overview.relations.items.filter(item => keys.has(item.fromPersonKey) && keys.has(item.toPersonKey)).map(item => ({ key: item.key, from: item.fromPersonKey, to: item.toPersonKey, label: item.label === "participant" ? relationships.participant : item.label, fields: ["置信", "强弱范围", "压力", "信息缺口"].map(label => ({ label, value: "当前投影未建模" })) })),
  };
}

export function snapshotRelationMap(state: FormalGraphState): RelationMapModel {
  return {
    nodes: state.agents.map(item => ({ key: item.id, label: item.display_name, kind: kinds[item.agent_type], description: item.relationship_to_user })),
    edges: state.edges.map(item => ({ key: item.id, from: item.from_agent_id, to: item.to_agent_id, label: relationships[item.relationship_type], fields: item.relationship_type === "participant" ? [{label:"关系依据",value:"已确认参与，关系强弱尚未建模"}] : [{ label: "快照置信标记", value: `${item.confidence}%（模型标记，不是现实发生概率）` }, ...Object.entries(item.weights).map(([label, value]) => ({ label: weights[label] ?? label, value: `${value}（只读模型参数）` }))], evidence: <GraphEvidenceSummary references={item.evidence_refs} /> })),
  };
}
