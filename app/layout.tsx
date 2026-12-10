import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Actkidvities Reimagined | Find their next favorite thing",
  description: "Discover activities, outings and gifts around New York and New Jersey, and plan them together."
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
