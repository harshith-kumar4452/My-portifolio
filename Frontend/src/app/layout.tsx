import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/Footer";
import { Experience } from "@/components/Experience";
import { Intro, INTRO_SCRIPT } from "@/components/Intro";
import { MiniHarshith } from "@/components/mini/MiniHarshith";
import { Nav } from "@/components/Nav";
import { getContent, visible } from "@/lib/content";
import { SITE_URL } from "@/lib/site";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const { profile: p } = await getContent();
  const title = `${p.name} | ${p.roles.join(", ")}`, description = p.description;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s | ${p.name}` },
    description,
    authors: [{ name: p.fullName }],
    icons: { icon: { url: "/assets/img/favicon.svg", type: "image/svg+xml" }, apple: "/assets/img/apple-touch-icon.png" },
    openGraph: { type: "website", siteName: p.name, title, description, url: "/" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export const viewport: Viewport = { themeColor: "#181715" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const c = visible(await getContent());
  return (
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
        <noscript>
          <style>{`.reveal{opacity:1!important;transform:none!important}.intro{display:none}`}</style>
        </noscript>
      </head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <Intro />
        <Experience />
        <Nav items={c.sections.filter((x) => x.menu).map(({ id, label }) => ({ id, label }))} />
        <main id="main">{children}</main>
        <Footer profile={c.profile} />
        <MiniHarshith avatar={c.avatar} />
      </body>
    </html>
  );
}
