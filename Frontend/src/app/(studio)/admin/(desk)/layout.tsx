import { redirect } from "next/navigation";
import { bundled } from "@/lib/content";
import { connected } from "@/lib/studio/database";
import { lend, openStudio, owner } from "@/lib/studio/owner";
import type { StoredFile } from "@/lib/studio/uploads";
import { NotSetUp } from "@/studio/NotSetUp";
import { Shell } from "@/studio/Shell";
import { Studio } from "@/studio/store";

/** Everything the Studio works with is read here, once, for the owner alone. Without an owner there is nothing to send. */
export default async function Desk({ children }: { children: React.ReactNode }) {
  if (!connected()) return <NotSetUp />;
  const me = await owner();
  if (!me) redirect("/admin/sign-in");
  const [{ draft, live, waiting }, { data, error }] = await Promise.all([openStudio(me), me.db.rpc("studio_files")]);
  if (error) throw new Error(`The Studio's database did not answer: ${error.message}`);
  const files = data as StoredFile[];
  return (
    <Studio start={{ email: me.email, bundled, draft, live, waiting, files, lent: await lend(me, files.map((f) => f.path)), key: !!process.env.OPENAI_API_KEY?.trim() }}>
      <Shell>{children}</Shell>
    </Studio>
  );
}
