import { redirect } from "next/navigation";
import { connected } from "@/lib/studio/database";
import { owner } from "@/lib/studio/owner";
import { NotSetUp } from "@/studio/NotSetUp";
import { SignIn } from "@/studio/SignIn";

export default async function Page() {
  if (!connected()) return <NotSetUp />;
  if (await owner()) redirect("/admin");
  return <SignIn />;
}
