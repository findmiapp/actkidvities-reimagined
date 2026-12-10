import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  businessBySlug, listingBySlug, listingImage, listingPrice, listingReviews, listings, listingTime,
} from "@/lib/discovery";
import style from "../../catalog.module.css";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const listing = await listingBySlug(slug);
  return listing ? { title: listing.title } : { title: "Listing unavailable" };
}

export default async function ListingPage({ params }: PageProps) {
  const { slug } = await params;
  const listing = await listingBySlug(slug);
  if (!listing) notFound();
  const [business, reviews, suggestions] = await Promise.all([
    listing.business_slug ? businessBySlug(listing.business_slug) : undefined,
    listingReviews(listing.slug),
    listings("", { category: listing.category }),
  ]);
  const related = suggestions.items.filter((row) => row.slug !== listing.slug).slice(0, 3);

  return (
    <main className={style.shell}>
      <Link href="/?all=1" className={style.back}>← Explore listings</Link>
      <section className={style.hero}>
        <div className={style.heroImg}>
          <Image src={listingImage(listing.image)} alt="" fill priority sizes="(max-width: 740px) 100vw, 52vw" />
        </div>
        <div className={style.summary}>
          <div className={style.eyebrow}>{listing.kind} · {listing.category}</div>
          <h1>{listing.title}</h1>
          <p>{listing.description}</p>
          <div className={style.menu}>
            <Link className={style.button} href={`/family?save=${listing.slug}`}>Save to family</Link>
            {listing.kind !== "Product" && <Link className={style.secondary} href={`/family?plan=${listing.slug}`}>Plan an outing</Link>}
            <Link className={style.secondary} href={`/registries?listing=${listing.slug}`}>Add to a registry</Link>
          </div>
        </div>
      </section>

      <dl className={style.facts}>
        <div><dt>Location</dt><dd>{listing.location}</dd></div>
        <div><dt>Ages</dt><dd>{listing.min_age}–{listing.max_age}</dd></div>
        <div><dt>{listing.kind === "Birthday" ? "Package price" : "Price"}</dt><dd>{listingPrice(listing.price)}</dd></div>
        <div><dt>{listing.starts_at ? "Scheduled" : "Setting"}</dt><dd>{listing.starts_at ? listingTime(listing.starts_at) : listing.setting}</dd></div>
      </dl>

      <section className={style.section}>
        <h2>Before you go</h2>
        <p>{listing.available ? "Available in the demonstration catalog." : "Currently unavailable."}
          {listing.capacity ? ` This package is shown for groups of up to ${listing.capacity} children.` : ""}
        </p>
        {listing.accessibility.length > 0 && <ul className={style.tags}>{listing.accessibility.map((feature) => <li key={feature}>{feature}</li>)}</ul>}
        {business &&
          <p><Link href={`/businesses/${business.slug}`} className={style.back}>Visit {business.name} →</Link></p>}
      </section>

      {reviews.length > 0 && <section className={style.section}>
        <h2>Sample reviews</h2>
        {reviews.map((review) => <div key={review.attribution}>
          <p>{review.body}</p>
          <p className={style.credit}>{review.attribution} · {review.stars} / 5 · Synthetic review</p>
        </div>)}
      </section>}

      {related.length > 0 && <section className={style.section}>
        <h2>More to explore</h2>
        <div className={style.cards}>{related.map((row) => <Link key={row.slug} className={style.card} href={`/listing/${row.slug}`}>
          <div className={style.cardArt}><Image alt="" src={listingImage(row.image)} fill sizes="(max-width: 740px) 48vw, 30vw" /></div>
          <small>{row.kind} · {row.location}</small>
          <strong>{row.title}</strong>
          <small>{listingPrice(row.price)}</small>
        </Link>)}</div>
      </section>}
    </main>
  );
}
