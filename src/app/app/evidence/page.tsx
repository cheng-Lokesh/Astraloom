import { DecisionWorkspace } from "@/components/decision-workspace/decision-workspace";

export default async function Page({ searchParams }: {
  searchParams: Promise<{ run_id?: string | string[] }>;
}) {
  const { run_id } = await searchParams;
  return <DecisionWorkspace module="evidence" runId={typeof run_id === "string" ? run_id : undefined} />;
}
