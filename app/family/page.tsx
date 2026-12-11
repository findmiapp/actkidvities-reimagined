import Link from "next/link";
import { addChild, createFamilyCollection, saveListing, saveProfile } from "../family-actions";
import { DemoAccess, Status, Workspace } from "../workspace-ui";
import { familyConfigured, familyContext } from "@/lib/family";
import { listingBySlug } from "@/lib/discovery";
import FamilyRecommendations from "./recommendations";
import { defaultCollections } from "@/lib/collection-input";

export const dynamic = "force-dynamic";

const neighborhoods = ["Brooklyn", "Staten Island", "Manhattan", "Jersey City", "Hoboken", "Bayonne"];
const childNames = ["Juniper", "Milo", "Clover", "River", "Indigo", "Wren", "Poppy", "Sage", "Rowan", "Fern"];
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

export default async function FamilyPage({ searchParams }: {
  searchParams: Promise<{ save?: string; plan?: string; status?: string }>;
}) {
  const params = await searchParams;
  const intent = params.plan ? "planned" : "saved";
  const selected = params.plan || params.save;
  const validSelection = typeof selected === "string" && /^[a-z0-9-]{1,100}$/.test(selected) ? selected : undefined;
  const [context, listing] = await Promise.all([
    familyContext(),
    validSelection ? listingBySlug(validSelection) : undefined
  ]);
  const returnPath = listing ? "/family?" + (intent === "planned" ? "plan=" : "save=") + listing.slug : "/family";
  const records = context?.user ? await Promise.all([
    context.client.from("family_profiles").select("neighborhood").eq("owner_id", context.user.id).maybeSingle(),
    context.client.from("fictional_children").select("display_name,age").eq("owner_id", context.user.id).order("age"),
    context.client.from("family_items").select("listing_slug,listing_title,kind,planned_for,collection,collection_id")
      .eq("owner_id", context.user.id).order("created_at", { ascending: false }).limit(50),
    context.client.from("family_collections").select("id,name").eq("owner_id", context.user.id).order("name")
  ]) : null;
  const items = records?.[2].data ?? [];
  const savedItems = items.filter((item) => item.kind === "saved");
  const customCollections = records?.[3].data ?? [];
  const collections = [
    ...defaultCollections.map((name) => ({ name, value: name, id: null as string | null })),
    ...customCollections.map(({ id, name }) => ({ name, value: "custom:" + id, id })),
  ];
  const planned = items.filter((item) => item.kind === "planned").sort((a, b) => (a.planned_for || "").localeCompare(b.planned_for || ""));
  const selectedDate = listing?.starts_at ? String(listing.starts_at).slice(0, 10) : new Date().toISOString().slice(0, 10);

  return <Workspace active="family" title="Family plans" intro="A home for the ideas you’ve saved and the days you’re looking forward to.">
    <Status value={params.status}/>
    {!context?.user ? <DemoAccess ready={familyConfigured} next={returnPath}/> : <>
      {listing && <section className="ak-panel ak-feature">
        <h2>{intent === "planned" ? "Plan an outing" : "Save a discovery"}</h2>
        <Link href={"/listing/" + listing.slug}>{listing.title}</Link>
        <form className="ak-inline" action={saveListing}>
          <input type="hidden" name="listing" value={listing.slug}/>
          <input type="hidden" name="intent" value={intent}/>
          {intent === "planned" ? <label>Choose a day<input type="date" name="date" defaultValue={selectedDate} required/></label>
            : <label>Collection<select name="collection">{collections.map(({ name, value }) => <option key={value} value={value}>{name}</option>)}</select></label>}
          <button>{intent === "planned" ? "Add to calendar" : "Save to collection"}</button>
        </form>
      </section>}
      <div className="ak-workspace-grid">
        <div>
          <section className="ak-panel">
            <h2>Family calendar</h2>
            {planned.length > 0 && <p><Link href="/family/calendar.ics" download>Download calendar</Link></p>}
            {planned.length ? <ul className="ak-workspace-list">{planned.map((item) => <li key={item.listing_slug}>
              <Link href={"/listing/" + item.listing_slug}>{item.listing_title}</Link>
              {item.planned_for && <small>{dateFormat.format(new Date(item.planned_for + "T00:00:00Z"))}</small>}
            </li>)}</ul> : <p>Choose “Plan” on a listing to add it to your calendar.</p>}
          </section>
          <section className="ak-panel">
            <h2>Saved collections</h2>
            {collections.map(({ id, name, value }) => {
              const saved = savedItems.filter((item) => id ? item.collection_id === id : !item.collection_id && item.collection === name);
              if (!id && !saved.length) return null;
              return <div key={value}><h3>{name}</h3>{saved.length
                ? <ul className="ak-workspace-list">{saved.map((item) => <li key={item.listing_slug}>
                    <Link href={"/listing/" + item.listing_slug}>{item.listing_title}</Link>
                  </li>)}</ul>
                : <p>Nothing saved here yet.</p>}</div>;
            })}
            {!savedItems.length && <p><Link href="/">Discover something to save</Link>.</p>}
            <form className="ak-inline" action={createFamilyCollection}>
              {intent === "saved" && listing && <input type="hidden" name="listing" value={listing.slug}/>}
              <label>New collection<input name="name" maxLength={40} required placeholder="Summer day trips"/></label>
              <button>Create collection</button>
            </form>
          </section>
        </div>
        <div>
          <section className="ak-panel">
            <h2>Neighborhood</h2>
            <form className="ak-inline" action={saveProfile}>
              <label>Home neighborhood<select name="neighborhood" defaultValue={records?.[0].data?.neighborhood ?? "Brooklyn"}>
                {neighborhoods.map((name) => <option key={name}>{name}</option>)}
              </select></label><button>Save preference</button>
            </form>
          </section>
          <section className="ak-panel">
            <h2>Fictional child profiles</h2>
            {!!records?.[1].data?.length && <ul className="ak-workspace-list">{records[1].data.map((child) => <li key={child.display_name}>
              {child.display_name} · Age {child.age}{' · '}
              <Link href={"/?q=" + encodeURIComponent("things to do for a " + child.age + "-year-old")}>Discover ideas</Link>
            </li>)}</ul>}
            <form className="ak-inline" action={addChild}>
              <label>Fictional name<select name="child">{childNames.map((name) => <option key={name}>{name}</option>)}</select></label>
              <label>Fictional age<input type="number" name="age" min="0" max="17" defaultValue="7" required/></label>
              <button>Save profile</button>
            </form>
          </section>
        </div>
      </div>
      <FamilyRecommendations
        ages={records?.[1].data?.map((child) => child.age) ?? []}
        neighborhood={records?.[0].data?.neighborhood}
        saved={items.map((item) => item.listing_slug)}
      />
    </>}
  </Workspace>;
}
