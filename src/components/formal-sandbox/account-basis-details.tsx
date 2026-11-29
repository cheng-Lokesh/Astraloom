import type { AccountBasis } from "@/lib/reality-intake/account-basis";

export function AccountBasisDetails({basis}:{basis:AccountBasis}) {
  return <details className="p-4">
        <summary>这次推演使用的现实材料</summary>
        <p className="my-2 text-sm">{basis.aiUsed ? "AI 已参与材料整理。" : "本轮采用你提供的材料。"}
          {basis.externalUsed ? "已取得外部来源。" : "本轮没有外部来源支撑。"}</p>
        <ul>{basis.items.map(item => <li key={item.key} className="my-2">
          <strong>{{reported:"本人陈述",interpretation:"个人判断",unknown:"待核实",extracted:"AI 提取",external:"外部来源"}[item.kind]}</strong>
          {" · "}{item.key} · {item.text} <small>{item.url ? <a href={item.url} target="_blank" rel="noreferrer">{item.source}</a> : item.source}</small>{item.scope && <p>{item.scope}</p>}
        </li>)}</ul>
      </details>;
}
