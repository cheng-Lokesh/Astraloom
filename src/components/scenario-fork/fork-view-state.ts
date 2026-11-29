export type ForkField = { key: string; label: string; value: string | null; unit: string; kind: "number" | "text"; strictlyPositive?: boolean; explanation: string };
export type ForkParent = { label: string; windowLabel: string; sourceLabel: string; preserved: string[]; fields: ForkField[] };
export type ForkDraft = { fieldKey: string; value: string; conditionConfirmed: boolean; scopeConfirmed: boolean };
export function initialForkDraft(parent: ForkParent): ForkDraft { return { fieldKey: parent.fields[0]?.key ?? "", value: parent.fields[0]?.value ?? "", conditionConfirmed: false, scopeConfirmed: false }; }
export function editForkDraft(draft: ForkDraft, change: Pick<ForkDraft, "fieldKey" | "value">): ForkDraft { return { ...draft, ...change, conditionConfirmed: false, scopeConfirmed: false }; }
export function forkIssue(parent: ForkParent, draft: ForkDraft): string | null {
  const field = parent.fields.find(item => item.key === draft.fieldKey);
  if (!field) return "这份历史尚无可用于分支编辑的条件。";
  if (field.value === null) return "原条件未知，暂不能用它建立单项数值差异。";
  const value = draft.value.trim();
  if (!value || value.length > 240) return "请填写不超过240字的明确条件。";
  if (field.kind === "number" && (!/^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/.test(value) || !Number.isFinite(Number(value)) || (Number(value) === 0 && field.strictlyPositive) || Number(value) > 1_000_000)) return field.strictlyPositive ? "请填写大于0、不超过100万且最多六位小数的数量。" : "请填写非负、不超过100万且最多六位小数的数量。";
  if (field.kind === "number" ? Number(value) === Number(field.value) : value === field.value.trim()) return "与原条件相同。请先改动一项条件，再检查差异。";
  return null;
}

export type DemoPair = { scope: "independent_example"; baseline: { parent: string; window: string; boundary: string }; branch: { parent: string; window: string; boundary: string }; rows: Array<{ label: string; baseline: string; branch: string; difference: string }>; derivation: string };
export function comparableDemoPair(pair: DemoPair): boolean { return pair.scope === "independent_example" && pair.baseline.parent === pair.branch.parent && pair.baseline.window === pair.branch.window && pair.baseline.boundary === pair.branch.boundary; }
