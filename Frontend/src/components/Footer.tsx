import { ArrowUp } from "lucide-react";
import type { Content } from "@/lib/content/schema";

export function Footer({ profile: p }: { profile: Content["profile"] }) {
  return (
    <footer className="footer">
      <p>© {new Date().getFullYear()} {p.name}, {p.location}</p>
      <nav aria-label="Social">
        <a href={p.github}>GitHub</a>
        <a href={p.linkedin}>LinkedIn</a>
        <a href={p.leetcode}>LeetCode</a>
        <a href={`mailto:${p.email}`}>Email</a>
      </nav>
      <a className="top" href="#main">Back to top <ArrowUp size={16} aria-hidden /></a>
    </footer>
  );
}
