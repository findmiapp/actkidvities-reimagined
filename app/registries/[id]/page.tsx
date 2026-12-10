import Link from "next/link";
import { notFound } from "next/navigation";
import { familyClient } from "@/lib/family";
import { Workspace } from "../../workspace-ui";

export const dynamic = "force-dynamic";

export default async function SharedRegistry({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/.test(id)) notFound();
  const client = await familyClient();
  if (!client) notFound();
  const { data: registry } = await client.from("registries").select("title,kind").eq("id", id).eq("is_public", true).maybeSingle();
  if (!registry) notFound();
  const { data: entries } = await client.from("registry_items").select("listing_slug,listing_title,kind").eq("registry_id", id);
  return <Workspace active="registries" title={registry.title} intro={registry.kind + " · Shared demo registry"}>
    <section className="ak-panel">
      <h2>On the wishlist</h2>
      {entries?.length ? <ul className="ak-workspace-list">{entries.map((item) => <li key={item.listing_slug}>
        <Link href={"/listing/" + item.listing_slug}>{item.listing_title}</Link><small>{item.kind}</small>
      </li>)}</ul> : <p>There are no items on this wishlist yet.</p>}
    </section>
  </Workspace>;
}
