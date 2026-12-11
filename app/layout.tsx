import type { Metadata } from "next";
import type { ReactNode } from "react";
import DiscoveryAssistant from "./discovery-assistant";
import "./globals.css";

const title = "Actkidvities Reimagined | Discover, plan & celebrate childhood";
const description = "Discover activities, events, experiences and gifts, organize family time, and build wishlists for every age and occasion. Explore local storefronts across NYC and North Jersey.";

const deploymentHost = process.env.VERCEL_URL;
const previewOrigin = deploymentHost && /^[a-z0-9-]+\.vercel\.app$/.test(deploymentHost)
  ? "https://" + deploymentHost : "http://127.0.0.1:3000";

export const metadata: Metadata = {
  metadataBase: new URL(previewOrigin),
  title,
  description,
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    url: "/",
    title,
    description,
    siteName: "Actkidvities Reimagined",
    images: [{ url: "/discovery-hero.webp", width: 1400, height: 933, alt: "Children exploring outdoors near the Brooklyn Bridge and New York City skyline." }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/discovery-hero.webp"] },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}<DiscoveryAssistant /></body></html>;
}
