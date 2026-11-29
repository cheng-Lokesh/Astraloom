import { ButtonLink, SurfaceCard } from "@/components/ui-foundation";

export function SupportHelp({ chinese }: { chinese: boolean }) {
  const questions = chinese ? [
    ["模拟结果是不是现实预测？", "先看当时的条件，再看模拟事件和依据。模拟频次不代表现实概率，也不能用于判断他人内心。"],
    ["如何核对一笔费用或一个结论？", "在结果中展开结论或事件依据，区分现实来源、输入假设和模拟变化。没有真实报价时继续保留未知，得到新资料后再复核。"],
    ["提交后断网，该再点一次吗？", "回到原推演或观察页面，使用页面提供的核对和重试入口。结果未确认时保留原请求，避免另开相同任务。"],
  ] : [
    ["Are simulation results real-world predictions?", "Review frozen conditions and simulated events first. Simulation frequencies are not real-world probabilities or evidence of another person's intentions."],
    ["How can I check a cost or conclusion?", "Open its evidence in the result. Keep reality sources, input assumptions and simulation changes separate. Keep unknown costs unknown until verified."],
    ["What if my connection drops after submitting?", "Return to the original Run or observation and use its recovery controls to check or retry the same request."],
  ];
  return <SurfaceCard className="space-y-4 !p-5"><h2 className="text-lg font-semibold">{chinese ? "先找到需要的帮助" : "Find the help you need"}</h2><div className="divide-y divide-[var(--mf-border)]">{questions.map(([question, answer]) => <details key={question} className="py-2"><summary className="min-h-11 cursor-pointer py-3 font-semibold">{question}</summary><p className="pb-3 text-sm leading-7 text-[var(--text-secondary)]">{answer}</p></details>)}</div><div className="flex flex-wrap gap-3"><ButtonLink variant="secondary" href="/app/archive">{chinese ? "查看推演历史" : "Open history"}</ButtonLink><ButtonLink variant="secondary" href="/app/billing">{chinese ? "费用与额度说明" : "Costs and usage"}</ButtonLink></div></SurfaceCard>;
}
