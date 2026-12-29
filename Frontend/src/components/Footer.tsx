import { ArrowUp } from "lucide-react";
import Link from "next/link";
import type { Content } from "@/lib/content/schema";
import { Visitors, Year } from "./Visitors";

export function Footer({ profile: p, visitors }: { profile: Content["profile"]; /** Show how many there have been. */ visitors: boolean }) {
  return (
    <footer className="footer">
      <div>
        <p>© <Year initial={new Date().getFullYear()} /> {p.name}, {p.location}</p>
        {visitors && <Visitors />}
      </div>
      <nav aria-label="Social">
        <a href={p.github}>GitHub</a>
        <a href={p.linkedin}>LinkedIn</a>
        <a href={p.leetcode}>LeetCode</a>
        <a href={`mailto:${p.email}`}>Email</a>
        <Link href="/privacy">Privacy</Link>
      </nav>
      <Link className="top" href="#main">Back to top <ArrowUp size={16} aria-hidden /></Link>
    </footer>
  );
}
