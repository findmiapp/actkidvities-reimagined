import Link from "next/link";
import { listingPrice, listings } from "@/lib/discovery";
import demoCatalog from "@/lib/demo-catalog.json";
import { readRegistryExampleCatalog } from "@/lib/registry-examples";
import { Workspace } from "../../workspace-ui";
import style from "./examples.module.css";

export const metadata = {
  title: "Registry ideas | Actkidvities Reimagined",
  description: "Explore fictional wishlists that combine gifts, outings, and creative experiences.",
};

export default async function RegistryExamplesPage() {
  const { examples, source } = await readRegistryExampleCatalog();
  const available = source === "fixture"
    ? demoCatalog.listings.filter((listing) => listing.published)
    : examples.length ? (await listings()).items : [];
  const bySlug = new Map(available.map((listing) => [listing.slug, listing]));

  return <Workspace active="registries" title="What could go on a wishlist?" intro="Browse fictional registries that mix things to unwrap with things to do together.">
    <div className={style.actions}>
      <Link href="/registries">Build my registry <span aria-hidden="true">→</span></Link>
    </div>
    {source === "fixture" && <p>Sample wishlists for this preview.</p>}
    {examples.length ? <section className={style.grid} aria-label="Example registries">
      {examples.map((example) => (
        <article className={style.example} key={example.slug}>
          <p className={style.kind}>{example.kind}</p>
          <h2>{example.title}</h2>
          <p>{example.description}</p>
          <ul>{example.listing_slugs.flatMap((slug) => {
            const listing = bySlug.get(slug);
            if (!listing) return [];
            return <li key={slug}>
              <Link href={`/listing/${slug}`}>{listing.title}</Link>
              <span>{listing.kind} · {listingPrice(listing.price)}</span>
            </li>;
          })}</ul>
        </article>
      ))}
    </section> : <section className="ak-panel">
      <h2>Explore gift and experience ideas</h2>
      <p>{source === "unavailable" ? "Example wishlists are temporarily unavailable." : "No example wishlists are available yet."} You can still browse the catalog for items to add.</p>
      <Link href="/?all=1#results">Browse discovery</Link>
    </section>}
  </Workspace>;
}
