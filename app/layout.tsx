import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

const title = "Actkidvities Reimagined | Find their next favorite thing";
const description = "Ask in your own words to find kids’ activities, events, birthday spots, and gifts around NYC and North Jersey. Save ideas, plan outings, and build family wishlists.";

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
    images: [{ url: "/discovery-hero.webp", width: 1400, height: 933, alt: "Children exploring a sunny garden trail near the Brooklyn Bridge" }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/discovery-hero.webp"] },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
