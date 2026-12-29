import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { draftMode } from "next/headers";
import type { CSSProperties } from "react";
import "./globals.css";
import "./details.css";
import { Counter } from "@/components/Counter";
import { Footer } from "@/components/Footer";
import { Experience } from "@/components/Experience";
import { MiniHarshith } from "@/components/mini/MiniHarshith";
import { Nav } from "@/components/Nav";
import { PreviewBar } from "@/components/PreviewBar";
import { Voice } from "@/components/voice/Voice";
import { hubot, mona } from "@/fonts";
import { getContent, visible } from "@/lib/content";
import { watched } from "@/lib/count";
import { ACCENTS } from "@/lib/content/schema";
import { SITE_URL } from "@/lib/site";
import { connected } from "@/lib/studio/database";
import { draftForPreview, owner } from "@/lib/studio/owner";
import { linesOf } from "@/lib/voice/lines";

/** Runs before the first paint, so that the page starts with the layout it will keep: held scenes if motion is welcome, a plain page if not. */
const MOTION = `matchMedia("(prefers-reduced-motion: reduce)").matches||document.documentElement.classList.add("motion");
(()=>{
  let timer;
  function daylight(){
    clearTimeout(timer);
    const now=new Date(), hour=now.getHours(), light=hour>=6 && hour<18;
    const next=new Date(now);
    next.setHours(hour<6?6:light?18:30,0,0,0);
    document.documentElement.dataset.theme=light?"light":"dark";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content",light?"#faf8f1":"#101112");
    timer=setTimeout(daylight,Math.max(1,next-now));
  }
  daylight();
  document.addEventListener("visibilitychange",daylight);
  window.addEventListener("pageshow",daylight);
  window.addEventListener("focus",daylight);
})();`;

export async function generateMetadata(): Promise<Metadata> {
  const { profile: p } = await getContent();
  const title = `${p.name} | ${p.roles.join(", ")}`, description = p.description, images = [{ url: p.share.src, alt: p.share.alt }];
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s | ${p.name}` },
    description,
    authors: [{ name: p.fullName }],
    icons: { icon: { url: "/assets/img/favicon.svg", type: "image/svg+xml" }, apple: "/assets/img/apple-touch-icon.png" },
    openGraph: { type: "website", siteName: p.name, title, description, url: "/", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export const viewport: Viewport = { themeColor: "#101112" };

export default async function RootLayout({ children, over }: { children: React.ReactNode; over: React.ReactNode }) {
  const c = visible(await getContent()), { site } = c;
  const previewing = (await draftMode()).isEnabled && !!(await owner());
  return (
    <html lang="en" className={`${hubot.variable} ${mona.variable}`} style={site.accent === "lime" ? undefined : ({ "--studio-accent": ACCENTS[site.accent] } as CSSProperties)} suppressHydrationWarning>
      {/* No <head> of our own: if what is in it arrives a moment late, React 19.3 loses its place there and builds the whole page again. */}
      <body>
        <script dangerouslySetInnerHTML={{ __html: MOTION }} />
        <noscript>
          <style>{`.reveal{opacity:1!important;transform:none!important}.voice-switch,.find-trigger{display:none!important}`}</style>
        </noscript>
        <Link className="skip" href="#main">Skip to content</Link>
        <Experience />
        <Nav entries={[
          { name: "Home", type: "Workspace", href: "/#home" },
          { name: "Hobbies", type: "Workspace", terms: "chess reading books notes", href: "/#hobbies" },
          ...c.sections.map(s => ({ name: s.label, type: "Section", terms: s.title, href: "/#" + s.id })),
          ...c.projects.map(p => ({ name: p.name, type: "Project", terms: p.stack.join(" "), href: p.featured || p.standalone ? "/projects/" + p.id : "/projects" })),
          ...c.skills.filter(() => c.sections.some(s => s.id === "stack")).map(s => ({ name: s.name, type: s.group, terms: s.aliases.join(" "), skill: s.id, href: "/#tech-" + s.id })),
        ]} items={[{ id: "home", label: "Home" }, ...c.sections.filter((x) => x.menu).map(({ id, label }) => ({ id, label }))]} voice={c.voice.on} />
        <main id="main">{children}</main>
        <Footer profile={c.profile} visitors={site.counting && site.visitors !== "never" && connected()} />
        {/* A case study that was opened from another page of the site lies over that page. */}
        {over}
        {c.voice.on && <Voice lines={linesOf(c)} note={c.voice.note} face={c.avatar.face} />}
        {(site.character || site.guide) && <MiniHarshith avatar={c.avatar} character={site.character} guide={site.guide} />}
        {previewing ? <PreviewBar draft={!!(await draftForPreview())} /> : site.counting && connected() && <Counter links={watched(c)} />}
      </body>
    </html>
  );
}
