import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/Footer";
import { Experience } from "@/components/Experience";
import { Intro, INTRO_SCRIPT } from "@/components/Intro";
import { MiniHarshith } from "@/components/mini/MiniHarshith";
import { Nav } from "@/components/Nav";
import { SITE, SITE_URL } from "@/lib/site";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

const TITLE = "Harshith Kumar | Software Engineer, AI & ML and Full-Stack Developer";
const DESC =
  "Harshith Kumar is a Computer Science student in Hyderabad, specialising in Data Science, who builds AI and full-stack products such as Maarg and Wanderly.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: "%s | Harshith Kumar" },
  description: DESC,
  authors: [{ name: SITE.fullName }],
  icons: { icon: { url: "/assets/img/favicon.svg", type: "image/svg+xml" }, apple: "/assets/img/apple-touch-icon.png" },
  openGraph: { type: "website", siteName: SITE.name, title: TITLE, description: DESC, url: "/" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC },
};

export const viewport: Viewport = { themeColor: "#181715" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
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
        <Nav />
        <main id="main">{children}</main>
        <Footer />
        <MiniHarshith />
      </body>
    </html>
  );
}
