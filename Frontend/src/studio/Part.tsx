"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Go } from "./Shell";
import { Achievements } from "./parts/Achievements";
import { History } from "./parts/History";
import { Media } from "./parts/Media";
import { Overview } from "./parts/Overview";
import { Profile } from "./parts/Profile";
import { Project, Projects } from "./parts/Projects";
import { Resume } from "./parts/Resume";
import { Skills } from "./parts/Skills";
import { Website } from "./parts/Website";

/** These come when they are opened, and are shown once they can be used. */
const wait = () => <p className="empty" data-coming>One moment.</p>;
const Guide = dynamic(() => import("./parts/Guide").then((m) => m.Guide), { ssr: false, loading: wait });
const Avatar = dynamic(() => import("./parts/Avatar").then((m) => m.Avatar), { ssr: false, loading: wait });
const Voice = dynamic(() => import("./parts/Voice").then((m) => m.Voice), { ssr: false, loading: wait });
const Messages = dynamic(() => import("./parts/Messages").then((m) => m.Messages), { ssr: false, loading: wait });
const Visits = dynamic(() => import("./parts/Visits").then((m) => m.Visits), { ssr: false, loading: wait });
const PARTS: Record<string, React.ComponentType> = { "": Overview, profile: Profile, projects: Projects, skills: Skills, achievements: Achievements, resume: Resume, media: Media, avatar: Avatar, voice: Voice, guide: Guide, website: Website, messages: Messages, visits: Visits, history: History };

/** The page of the Studio that the address asks for. */
export function Part() {
  const [page, id, more] = usePathname().replace(/^\/admin\/?/, "").split("/");
  if (page === "projects" && id && !more) return <Project key={id} id={id} />;
  const Page = id ? undefined : PARTS[page];
  return Page ? <Page /> : <p className="empty">There is no such page in the Studio. <Go to="">Go to the overview</Go></p>;
}
