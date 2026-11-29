import Link from "next/link";

import RunningWorkbench from "./running-workbench";

export default async function RunningPage({ searchParams }: {
  searchParams: Promise<{ demo?: string | string[]; run_id?: string | string[] }>;
}) {
  const { demo, run_id: runId } = await searchParams;
  if (demo !== "1" || runId !== undefined) return <RunningWorkbench />;

  return (
    <main id="main-content" className="grid h-dvh min-h-0 grid-rows-[auto_minmax(0,1fr)] bg-[var(--astral-void)]">
      <header className="flex min-w-0 items-center justify-between gap-3 border-b border-[var(--astral-hair)] px-3 sm:px-6">
        <h1 className="py-2 text-sm font-normal text-[var(--astral-silver)]">
          3D 深空沙盘 <span className="ml-1 text-xs text-[var(--astral-ash)]">· 示例剧本</span>
        </h1>
        <Link href="/app/dashboard" className="inline-flex min-h-11 shrink-0 items-center px-1 text-sm text-[var(--astral-gold)] hover:underline focus-visible:outline">
          退出示例
        </Link>
      </header>
      <iframe
        title="Gemini 3D 深空推演星图演示"
        src="/demos/astraloom-cosmic-preview.html"
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        className="block h-full w-full border-0"
      />
    </main>
  );
}
