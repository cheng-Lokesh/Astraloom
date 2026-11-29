import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function NaturalHistory({
  owner,
  full = false,
  page = 0,
}: {
  owner: string;
  full?: boolean;
  page?: number;
}) {
  const client = await createSupabaseServerClient();
  const size = full ? 25 : 3;
  const result = await client
    ?.from("natural_simulation_runs")
    .select("id,question,created_at")
    .eq("user_id", owner)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(page * size, page * size + size);
  if (!result || result.error)
    return <p role="status">暂时无法读取自然推演档案。</p>;
  if (!result.data.length && !full) return null;
  return (
    <section className="mx-auto my-6 w-full max-w-5xl space-y-3 border-y border-[var(--astral-hair)] p-4">
      <h2 className="text-xl">自然推演记录</h2>
      {!result.data.length && <p>这里暂时没有记录。</p>}
      <ul>
        {result.data.slice(0, size).map((run) => (
          <li key={run.id} className="py-2">
            <Link
              className="underline"
              href={"/app/simulation/natural/" + run.id}
            >
              {run.question}
            </Link>
            <time className="ml-2 text-xs" dateTime={run.created_at}>
              {new Date(run.created_at).toLocaleDateString("zh-CN", {
                timeZone: "Asia/Shanghai",
              })}
            </time>
          </li>
        ))}
      </ul>
      {full && page > 0 && (
        <Link
          className="mr-3 underline"
          href={"/app/simulation/natural?page=" + (page - 1)}
        >
          上一页
        </Link>
      )}
      {result.data.length > size && (
        <Link
          className="underline"
          href={
            full
              ? "/app/simulation/natural?page=" + (page + 1)
              : "/app/simulation/natural"
          }
        >
          {full ? "下一页" : "查看全部自然推演"}
        </Link>
      )}
    </section>
  );
}
