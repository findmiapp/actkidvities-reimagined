import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { familyClient } from "@/lib/family";
import { Workspace } from "../../workspace-ui";
import styles from "../registry.module.css";

export const dynamic = "force-dynamic";

type SharedRegistryData = {
  title: string;
  kind: string;
  description?: string;
  items: {
    listing_slug: string;
    listing_title: string;
    kind: string;
    quantity?: number;
    priority?: "standard" | "high";
  }[];
};

const readPublicRegistry = cache(async (id: string): Promise<SharedRegistryData | null> => {
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)) return null;
  const client = await familyClient();
  if (!client) return null;
  const { data } = await client.rpc("read_shared_registry", { requested_id: id });
  return data as SharedRegistryData | null;
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const registry = await readPublicRegistry(id);
  const title = registry ? `${registry.title} | Actkidvities Reimagined` : "Registry unavailable";
  return {
    title,
    robots: { index: false, follow: false },
    ...(registry ? { alternates: { canonical: "/registries/" + id } } : {}),
  };
}

export default async function SharedRegistry({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const registry = await readPublicRegistry(id);
  if (!registry) notFound();
  const entries = registry.items;
  return <Workspace active="registries" title={registry.title} intro={registry.kind + " · Shared registry"}>
    <section className="ak-panel">
      <h2>On the wishlist</h2>
      {registry.description && <p className={styles.descriptionText}>{registry.description}</p>}
      {entries?.length ? <ul className="ak-workspace-list">{entries.map((item) => <li key={item.listing_slug}>
        <Link href={"/listing/" + item.listing_slug}>{item.listing_title}</Link>
        <small>{item.kind}{item.quantity !== undefined ? " · Qty " + item.quantity : ""}{item.priority === "high" ? " · Most wanted" : ""}</small>
      </li>)}</ul> : <p>There are no items on this wishlist yet.</p>}
    </section>
  </Workspace>;
}
