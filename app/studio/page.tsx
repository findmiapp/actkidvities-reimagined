import Link from "next/link";
import { publishOffering } from "../family-actions";
import { DemoAccess, Status, Workspace } from "../workspace-ui";
import { familyConfigured, familyContext, studioConfigured } from "@/lib/family";

export const dynamic = "force-dynamic";
const neighborhoods = ["Brooklyn", "Staten Island", "Manhattan", "Jersey City", "Hoboken", "Bayonne"];

export default async function StudioPage({ searchParams }: { searchParams: Promise<{ status?: string; listing?: string }> }) {
  const [{ status, listing }, context] = await Promise.all([searchParams, familyContext()]);
  const ownedLink = typeof listing === "string" && /^studio-demo-[a-f0-9]{20}$/.test(listing);
  return <Workspace active="studio" title="The business studio" intro="Publish a fictional offering and see it appear in public discovery.">
    <Status value={status}/>
    {status === "saved" && ownedLink && <section className="ak-panel ak-feature">
      <h2>Your offering is published</h2>
      <Link href={"/listing/" + listing}>View published listing →</Link>
    </section>}
    <div className="ak-workspace-grid">
      <div>
        {!context?.user ? <DemoAccess ready={familyConfigured} next="/studio"/> : <section className="ak-panel">
          <h2>Prepare an offering</h2>
          <p>Each demo session can publish and update one fictional listing.</p>
          {studioConfigured ? <form action={publishOffering}>
            <label>Offering template<select name="template">
              <option value="activity">After-school Paper Engineering · Activity</option>
              <option value="event">Little Lantern Walk · Event</option>
              <option value="experience">Neighborhood Sound Lab · Experience</option>
              <option value="product">Pocket Planet Field Kit · Product</option>
              <option value="birthday">Cardboard Kingdom Birthday · Birthday package</option>
            </select></label>
            <label>Location<select name="location">{neighborhoods.map((name) => <option key={name}>{name}</option>)}</select></label>
            <label>Price ($)<input type="number" name="price" defaultValue="25" min="0" max="300" required/></label>
            <button name="intent" value="publish">Publish to discovery</button>
            <button className="ak-secondary" name="intent" value="draft">Save as draft</button>
          </form> : <p role="status">The secure publishing connection is being prepared.</p>}
        </section>}
      </div>
      <div>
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
