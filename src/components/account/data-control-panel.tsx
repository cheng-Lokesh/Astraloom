import { Button, ButtonLink, SurfaceCard } from "@/components/ui-foundation";

export function DataControlPanel({ chinese }: { chinese: boolean }) {
  return <SurfaceCard className="space-y-4 !p-5">
    <h2 className="text-lg font-semibold">{chinese ? "账户资料与历史记录" : "Account data and history"}</h2>
    <p className="text-sm leading-7 text-[var(--text-secondary)]">{chinese ? "现实资料和已保存推演在各自页面管理。下面的账户导出与删除尚未接通。" : "Manage your saved profile and Runs in their own pages. Account export and deletion are not connected yet."}</p>
    <div className="flex flex-wrap gap-3"><ButtonLink href="/app/reality-profile" variant="secondary">{chinese ? "查看现实资料" : "Open life profile"}</ButtonLink><ButtonLink href="/app/archive" variant="secondary">{chinese ? "查看历史记录" : "Open history"}</ButtonLink></div>
    <div className="grid gap-4 pt-2">
      <section className="rounded-md border border-[var(--mf-border)] p-4"><h3 className="font-semibold">{chinese ? "导出账户资料" : "Export account data"}</h3><p className="my-3 text-sm leading-7 text-[var(--text-secondary)]">{chinese ? "尚未接通。当前无法生成包含现实资料、推演和本人观察的账户数据文件。" : "Not connected. A complete account archive cannot be generated yet."}</p><Button disabled variant="secondary">{chinese ? "账户导出暂不可用" : "Export unavailable"}</Button></section>
      <section className="rounded-md border border-[var(--mf-border)] p-4"><h3 className="font-semibold">{chinese ? "删除账户与历史" : "Delete account and history"}</h3><p className="my-3 text-sm leading-7 text-[var(--text-secondary)]">{chinese ? "尚未接通。下方清理只处理浏览器内列出的旧版本地草稿。" : "Not connected. Browser cleanup only affects the listed legacy local drafts."}</p><Button disabled variant="secondary">{chinese ? "账户删除暂不可用" : "Deletion unavailable"}</Button></section>
    </div>
  </SurfaceCard>;
}
