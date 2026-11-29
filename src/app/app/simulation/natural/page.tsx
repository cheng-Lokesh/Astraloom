import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NaturalHistory } from "./history";
export const dynamic = "force-dynamic";
export default async function NaturalArchive({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const client = await createSupabaseServerClient();
  const user = (await client?.auth.getUser())?.data.user;
  if (!user || user.is_anonymous)
    redirect("/login?next=%2Fapp%2Fsimulation%2Fnatural");
  const index = Number((await searchParams).page ?? 0);
  return (
    <AppShell>
      <main id="main-content">
        <NaturalHistory
          owner={user.id}
          full
          page={
            Number.isSafeInteger(index) && index >= 0 && index < 100000
              ? index
              : 0
          }
        />
      </main>
    </AppShell>
  );
}
