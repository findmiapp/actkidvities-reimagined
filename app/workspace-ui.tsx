import Link from "next/link";
import type { ReactNode } from "react";
import { accountAuthConfigured } from "@/lib/account-auth";
import { startDemo } from "./family-actions";
import "./workspace.css";

export function Workspace({
  active, title, intro, children
}: {
  active: "family" | "registries" | "studio" | "account";
  title: string;
  intro: string;
  children: ReactNode;
}) {
  const routes = [
    { href: "/", label: "Discover" },
    { href: "/family", label: "Family" },
    { href: "/registries", label: "Registries" },
    { href: "/studio", label: "For businesses" },
    ...(accountAuthConfigured || active === "account" ? [{ href: "/auth", label: "Account" }] : [])
  ];
  return <div className="ak-workspace">
    <header className="ak-workspace-header">
      <div>
        <Link className="ak-workspace-brand" href="/">Actkidvities<span>.</span></Link>
        <nav aria-label="Main navigation">{routes.map(({ href, label }) =>
          <Link href={href} key={href} aria-current={href === (active === "account" ? "/auth" : "/" + active) ? "page" : undefined}>{label}</Link>
        )}</nav>
      </div>
    </header>
    <main>
      <section className="ak-workspace-hero">
        <h1>{title}</h1>
        <p>{intro}</p>
      </section>
      {children}
    </main>
    <footer>Post-competition development · Fictional data</footer>
  </div>;
}

export function Status({ value }: { value?: string }) {
  if (!value) return null;
  const message = value === "saved" ? "Changes saved." : value === "unavailable"
    ? "This Supabase connection is unavailable right now."
    : "That action couldn’t be completed. Please try again.";
  return <p className="ak-workspace-status" role="status">{message}</p>;
}

export function DemoAccess({ ready, next }: { ready: boolean; next: string }) {
  return <section className="ak-panel">
    <h2>Explore with a demo session</h2>
    <p>Use fictional profiles in your own browser. No email or personal details required.</p>
    {ready
      ? <form action={startDemo}><input type="hidden" name="next" value={next}/><button>Start demo session</button></form>
      : <p role="status">Demo sessions require an isolated Family backend.</p>}
    {accountAuthConfigured && <p><Link href={"/auth?" + new URLSearchParams({ next })}>Sign in with email</Link></p>}
  </section>;
}
