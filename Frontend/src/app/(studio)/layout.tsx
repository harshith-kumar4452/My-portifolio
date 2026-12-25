import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./studio.css";
import { SITE_URL } from "@/lib/site";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

/** Made for whoever asks, at that moment. Nothing here may be kept and given to someone else. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Portfolio Studio",
  robots: { index: false, follow: false },
  icons: { icon: { url: "/assets/img/favicon.svg", type: "image/svg+xml" } },
};
export const viewport: Viewport = { themeColor: "#181715" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={archivo.variable}><body>{children}</body></html>;
}
