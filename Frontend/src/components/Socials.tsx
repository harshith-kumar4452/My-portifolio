import { cn } from "@/lib/cn";
import { CodechefIcon, GithubIcon, LeetcodeIcon, LinkedinIcon, MailIcon } from "@/lib/icons";
import { SITE } from "@/lib/site";

const LINKS = [
  { label: "GitHub", handle: `@${SITE.githubHandle}`, href: SITE.github, Icon: GithubIcon },
  { label: "LinkedIn", handle: "harshith-kumar-kakkirala", href: SITE.linkedin, Icon: LinkedinIcon },
  { label: "LeetCode", handle: `@${SITE.leetcodeHandle}`, href: SITE.leetcode, Icon: LeetcodeIcon },
  { label: "CodeChef", handle: `@${SITE.codechefHandle}`, href: SITE.codechef, Icon: CodechefIcon },
  { label: "Email", handle: SITE.email, href: `mailto:${SITE.email}`, Icon: MailIcon },
] as const;

/** Row of social/profile links. `labels` shows the platform name next to each icon. */
export function Socials({ labels = false, className }: { labels?: boolean; className?: string }) {
  return (
    <ul className={cn("socials", labels && "socials-labelled", className)} aria-label="Social profiles">
      {LINKS.map(({ label, handle, href, Icon }) => {
        const external = !href.startsWith("mailto:");
        return (
          <li key={label}>
            <a
              href={href}
              className="social"
              aria-label={`${label} — ${handle}`}
              title={`${label} — ${handle}`}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            >
              <Icon />
              {labels && <span>{label}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
