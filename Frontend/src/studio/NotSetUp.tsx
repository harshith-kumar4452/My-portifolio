import Link from "next/link";
import { missing } from "@/lib/studio/database";

/** What /admin says before the owner has connected a database. It gives nothing away and offers nothing that would not work. */
export function NotSetUp() {
  const names = missing();
  return (
    <main className="door">
      <h1>The Studio is not set up yet</h1>
      <p>It keeps drafts, published versions and files in a Supabase project, and none is connected. The site works without it, with the content in its code.</p>
      <p>To connect one, follow “Portfolio Studio” in the project’s README. The server still needs:</p>
      <ul>{names.map((n) => <li key={n}><code>{n}</code></li>)}</ul>
      <Link className="button" href="/">Go to the site</Link>
    </main>
  );
}
