import Link from "next/link";
import { addChild, saveListing, saveProfile } from "../family-actions";
import { DemoAccess, Status, Workspace } from "../workspace-ui";
import { familyConfigured, familyContext } from "@/lib/family";
import { listingBySlug } from "@/lib/discovery";
import FamilyRecommendations from "./recommendations";

export const dynamic = "force-dynamic";

const neighborhoods = ["Brooklyn", "Staten Island", "Manhattan", "Jersey City", "Hoboken", "Bayonne"];
const childNames = ["Juniper", "Milo", "Clover", "River", "Indigo", "Wren", "Poppy", "Sage", "Rowan", "Fern"];
const collections = ["Favorites", "Weekend ideas", "Rainy-day list", "Gifts & birthdays"];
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
    context.client.from("family_items").select("listing_slug,listing_title,kind,planned_for,collection")
      .eq("owner_id", context.user.id).order("created_at", { ascending: false }).limit(50)
  ]) : null;
  const items = records?.[2].data ?? [];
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
            : <label>Collection<select name="collection">{collections.map((name) => <option key={name}>{name}</option>)}</select></label>}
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
            {items.some((item) => item.kind === "saved") ? collections.map((collection) => {
              const saved = items.filter((item) => item.kind === "saved" && item.collection === collection);
              if (!saved.length) return null;
              return <div key={collection}><h3>{collection}</h3><ul className="ak-workspace-list">{saved.map((item) => <li key={item.listing_slug}>
                <Link href={"/listing/" + item.listing_slug}>{item.listing_title}</Link>
              </li>)}</ul></div>;
            }) : <p><Link href="/">Discover something to save</Link>.</p>}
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
