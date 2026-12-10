import type { Metadata } from "next";
import type { ReactNode } from "react";
import DiscoveryAssistant from "./discovery-assistant";
import "./globals.css";

const title = "Actkidvities Reimagined | Discover, plan & celebrate childhood";
const description = "Discover activities, events, experiences and gifts, organize family time, and build wishlists for every age and occasion. Explore local storefronts across NYC and North Jersey.";

export const metadata: Metadata = {
  metadataBase: new URL("https://actkidvities-reimagined.vercel.app"),
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    title,
    description,
    siteName: "Actkidvities Reimagined",
    images: [{ url: "/og-ecosystem.png", width: 1200, height: 630, alt: "Actkidvities Reimagined. Everything childhood. Discover, plan and celebrate." }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/og-ecosystem.png"] },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}<DiscoveryAssistant /></body></html>;
}
