import { ArrowUp } from "lucide-react";
import { SITE } from "@/lib/site";

export function Footer() {
  return (
    <footer className="footer">
      <p>© {new Date().getFullYear()} {SITE.name}, {SITE.location}</p>
      <nav aria-label="Social">
        <a href={SITE.github}>GitHub</a>
        <a href={SITE.linkedin}>LinkedIn</a>
        <a href={SITE.leetcode}>LeetCode</a>
        <a href={`mailto:${SITE.email}`}>Email</a>
      </nav>
      <a className="top" href="#main">Back to top <ArrowUp size={16} aria-hidden /></a>
    </footer>
  );
}
