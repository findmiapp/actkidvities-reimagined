import { createHash } from "node:crypto";
import Link from "next/link";
import { publishOffering, saveDemoStorefront } from "../family-actions";
import { businessBySlug } from "@/lib/discovery";
import { DemoAccess, Status, Workspace } from "../workspace-ui";
import { discoveryWriter, familyConfigured, familyContext, studioConfigured } from "@/lib/family";

export const dynamic = "force-dynamic";
const neighborhoods = ["Brooklyn", "Staten Island", "Manhattan", "Jersey City", "Hoboken", "Bayonne"];
const storefronts = [
  { value: "maker", name: "Paper Moon Makers" },
  { value: "outdoors", name: "Little Trail Collective" },
  { value: "music", name: "Bright Note Studio" },
];

type ManagedOffering = {
  slug: string;
  title: string;
  kind: string;
  location: string;
  price: number;
  published: boolean;
};

async function managedOffering(owner: string): Promise<ManagedOffering | undefined> {
  const discovery = discoveryWriter();
  if (!discovery) return;
  const { data } = await discovery.rpc("read_demo_offering", {
    bridge_token: process.env.DISCOVERY_BRIDGE_TOKEN!,
    owner,
  });
  return Array.isArray(data) ? data[0] : undefined;
}

export default async function StudioPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ status }, context] = await Promise.all([searchParams, familyContext()]);
  const actor = context?.user;
  const mayPublish = actor?.is_anonymous || actor?.app_metadata.competition_demo === true;
  const eligibleActor = actor && mayPublish && studioConfigured ? actor : null;
  const bridgeToken = process.env.DISCOVERY_BRIDGE_TOKEN;
  const [offering, storefront] = eligibleActor && bridgeToken ? await Promise.all([
    managedOffering(eligibleActor.id),
    businessBySlug("studio-shop-" + createHash("sha256").update(bridgeToken + "/storefront/" + eligibleActor.id).digest("hex").slice(0, 20)),
  ]) : [];

  return <Workspace active="studio" title="The business studio" intro="Publish a fictional offering and see it appear in public discovery.">
    <Status value={status}/>
    {offering && <section className="ak-panel ak-feature">
      <h2>{offering.title}</h2>
      <p>{offering.published ? "Published" : "Draft"} · {offering.kind} · {offering.location}</p>
      {offering.published && <Link href={"/listing/" + offering.slug}>View published listing →</Link>}
    </section>}
    <div className="ak-workspace-grid">
      <div>
        {!actor ? <DemoAccess ready={familyConfigured} next="/studio"/> : <section className="ak-panel">
          <h2>{offering ? "Edit your offering" : "Prepare an offering"}</h2>
          <p>Each demo session can publish and update one fictional listing.</p>
          {studioConfigured && mayPublish ? <form action={publishOffering}>
            <label>Offering template<select name="template" defaultValue={offering?.kind.toLowerCase() ?? "activity"}>
              <option value="activity">After-school Paper Engineering · Activity</option>
              <option value="event">Little Lantern Walk · Event</option>
              <option value="experience">Neighborhood Sound Lab · Experience</option>
              <option value="product">Pocket Planet Field Kit · Product</option>
              <option value="birthday">Cardboard Kingdom Birthday · Birthday package</option>
            </select></label>
            <label>Location<select name="location" defaultValue={offering?.location ?? "Brooklyn"}>{neighborhoods.map((name) => <option key={name}>{name}</option>)}</select></label>
            <label>Price ($)<input type="number" name="price" defaultValue={offering?.price ?? 25} min="0" max="300" required/></label>
            <button name="intent" value="publish">{offering?.published ? "Update publication" : "Publish to discovery"}</button>
            <button className="ak-secondary" name="intent" value="draft">{offering?.published ? "Move back to draft" : "Save as draft"}</button>
          </form> : <p role="status">{mayPublish ? "Publishing is temporarily unavailable." : "Publishing is available in a restricted demo session."}</p>}
        </section>}
      </div>
      <div>
        {eligibleActor && <section className="ak-panel">
          <h2>Your storefront</h2>
          {storefront && <p><Link href={"/businesses/" + storefront.slug}>{storefront.name} →</Link></p>}
          <form action={saveDemoStorefront}>
            <label>Fictional business<select name="storefront" defaultValue={storefronts.find(({ name }) => name === storefront?.name)?.value ?? "maker"}>
              {storefronts.map(({ value, name }) => <option key={value} value={value}>{name}</option>)}
            </select></label>
            <label>Business location<select name="storefrontLocation" defaultValue={storefront?.location ?? "Brooklyn"}>
              {neighborhoods.map((name) => <option key={name}>{name}</option>)}
            </select></label>
            <button>{storefront ? "Update storefront" : "Publish storefront"}</button>
          </form>
        </section>}
        <section className="ak-panel">
          <h2>Membership</h2>
          <p>Illustrative pricing. Checkout is disabled for this demo.</p>
          <ul className="ak-workspace-list">
            <li><strong>Free</strong><small>$0</small></li>
            <li><strong>Membership</strong><small>$149 quarterly or $299 annually</small></li>
            <li><strong>Managed Pro</strong><small>$99 monthly or $899 annually</small></li>
          </ul>
        </section>
      </div>
    </div>
  </Workspace>;
}
