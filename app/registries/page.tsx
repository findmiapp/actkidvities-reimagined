import Link from "next/link";
import { changeRegistryItem, createOrEditRegistry } from "../family-actions";
import { DemoAccess, Status, Workspace } from "../workspace-ui";
import { familyConfigured, familyContext } from "@/lib/family";
import { listings } from "@/lib/discovery";
import { registryDescriptionLength, registryQuantityLimit } from "@/lib/registry-input";
import ShareRegistry from "./share-registry";
import styles from "./registry.module.css";

export const dynamic = "force-dynamic";
const registryTypes = ["Birthday", "Holiday", "General wishlist", "Baby registry", "Educational wishlist", "Experience wishlist"];

type Registry = { id: string; title: string; kind: string; is_public: boolean; description?: string };
type RegistryItem = {
  listing_slug: string;
  listing_title: string;
  kind: string;
  quantity?: number;
  priority?: "standard" | "high";
};

function DescriptionField({ defaultValue }: { defaultValue?: string }) {
  return <label><span>Description <span className={styles.optional}>(optional)</span></span>
    <textarea className={styles.description} name="description" defaultValue={defaultValue} rows={3} maxLength={registryDescriptionLength}/>
    <small>This appears on public registries. Use fictional details in the demo.</small>
  </label>;
}

export default async function RegistriesPage({ searchParams }: {
  searchParams: Promise<{ registry?: string; listing?: string; status?: string }>;
}) {
  const params = await searchParams;
  const context = await familyContext();
  const owner = context?.user?.id;
  const pendingListing = typeof params.listing === "string" && /^[a-z0-9-]{1,100}$/.test(params.listing) ? params.listing : "";
  const owned = owner && context ? await context.client.from("registries")
    .select("id,title,kind,is_public,description").eq("owner_id", owner).order("created_at", { ascending: false }).limit(30) : null;
  const detailsEnabled = Boolean(owned && !owned.error);
  const legacyOwned = owned?.error?.code === "42703" && context && owner ? await context.client.from("registries")
    .select("id,title,kind,is_public").eq("owner_id", owner).order("created_at", { ascending: false }).limit(30) : null;
  const registries: Registry[] = owned?.data ?? legacyOwned?.data ?? [];
  const current = registries.find((entry) => entry.id === params.registry) ?? registries[0];
  const [existing, catalog] = current && context ? await Promise.all([
    detailsEnabled
      ? context.client.from("registry_items").select("listing_slug,listing_title,kind,quantity,priority")
        .eq("registry_id", current.id).order("priority").order("listing_title")
      : context.client.from("registry_items").select("listing_slug,listing_title,kind").eq("registry_id", current.id),
    listings()
  ]) : [null, null];
  const entries: RegistryItem[] = existing?.data ?? [];
  return <Workspace active="registries" title="Universal registries" intro="Collect products and experiences on one wishlist, then share it when you’re ready.">
    <Status value={params.status}/>
    {!owner ? <DemoAccess ready={familyConfigured} next={"/registries" + (pendingListing ? "?listing=" + pendingListing : "")}/> : <div className="ak-workspace-grid">
      <div>
        {current && <section className="ak-panel">
          <h2>{current.title}</h2>
          <p>{current.kind} · {current.is_public ? "Shareable" : "Private"}</p>
          {current.description && <p className={styles.descriptionText}>{current.description}</p>}
          {current.is_public && <ShareRegistry id={current.id}/>}
          {!!entries.length && <ul className="ak-workspace-list">{entries.map((item) => <li key={item.listing_slug}>
            <Link href={"/listing/" + item.listing_slug}>{item.listing_title}</Link>
            <small>{item.kind}{detailsEnabled ? " · Qty " + (item.quantity ?? 1) : ""}{item.priority === "high" ? " · Most wanted" : ""}</small>
            {detailsEnabled ? <details className={styles.itemControls}>
              <summary aria-label={"Manage " + item.listing_title}>Manage item</summary>
              <form className="ak-inline" action={changeRegistryItem}>
                <input type="hidden" name="registry" value={current.id}/>
                <input type="hidden" name="listing" value={item.listing_slug}/>
                <label>Quantity<input name="quantity" type="number" min={1} max={registryQuantityLimit} defaultValue={item.quantity ?? 1} required/></label>
                <label>Priority<select name="priority" defaultValue={item.priority ?? "standard"}>
                  <option value="standard">Standard</option><option value="high">Most wanted</option>
                </select></label>
                <button name="intent" value="update-options">Save item</button>
                <button name="intent" value="remove" formNoValidate className="ak-secondary">Remove</button>
              </form>
            </details> : <form action={changeRegistryItem}>
              <input type="hidden" name="registry" value={current.id}/>
              <input type="hidden" name="listing" value={item.listing_slug}/>
              <button name="intent" value="remove" className="ak-secondary">Remove</button>
            </form>}
          </li>)}</ul>}
          {!!catalog?.items.length && <form action={changeRegistryItem} className="ak-inline">
            <input type="hidden" name="registry" value={current.id}/>
            <label>Add a product or experience
              <select name="listing" defaultValue={pendingListing || catalog.items[0]?.slug}>
                {catalog.items.map((item) => <option key={item.slug} value={item.slug}>{item.title} · {item.kind}</option>)}
              </select>
            </label>
            <button>Add to registry</button>
          </form>}
        </section>}
        <section className="ak-panel">
          <h2>Your registries</h2>
          {registries.length ? <ul className="ak-workspace-list">{registries.map((entry) =>
            <li key={entry.id}>
              <Link href={"/registries?registry=" + entry.id + (pendingListing ? "&listing=" + pendingListing : "")}>{entry.title}</Link>
              <small>{entry.kind} · {entry.is_public ? "Shareable" : "Private"}</small>
            </li>)}</ul> : <p>Start with a birthday, holiday, or any list worth keeping.</p>}
        </section>
      </div>
      <div>
        <section className="ak-panel ak-feature">
          <h2>Create a registry</h2>
          <form action={createOrEditRegistry}>
            {pendingListing && <input type="hidden" name="listing" value={pendingListing}/>}
            <label>Name<input name="title" placeholder="A winter of adventures" maxLength={80} required/></label>
            {detailsEnabled && <DescriptionField/>}
            <label>Type<select name="kind">{registryTypes.map((kind) => <option key={kind}>{kind}</option>)}</select></label>
            <label>Visibility<select name="visibility"><option value="private">Private</option><option value="public">Public and shareable</option></select></label>
            <button>Create registry</button>
          </form>
        </section>
        {!!current && <section className="ak-panel">
          <h2>Edit this registry</h2>
          <form action={createOrEditRegistry}>
            <input type="hidden" name="registry" value={current.id}/>
            <label>Name<input name="title" maxLength={80} defaultValue={current.title} required/></label>
            {detailsEnabled && <DescriptionField defaultValue={current.description}/>}
            <label>Type<select name="kind" defaultValue={current.kind}>{registryTypes.map((kind) => <option key={kind}>{kind}</option>)}</select></label>
            <label>Visibility<select name="visibility" defaultValue={current.is_public ? "public" : "private"}><option value="private">Private</option><option value="public">Public and shareable</option></select></label>
            <button>Save changes</button>
          </form>
        </section>}
      </div>
    </div>}
  </Workspace>;
}
