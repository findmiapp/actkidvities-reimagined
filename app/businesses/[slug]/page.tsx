import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { businessBySlug, businessListings, listingImage, listingPrice } from "@/lib/discovery";
import style from "../../catalog.module.css";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const business = await businessBySlug(slug);
  return business ? { title: business.name } : { title: "Business unavailable" };
}

export default async function BusinessPage({ params }: PageProps) {
  const { slug } = await params;
  const [business, offerings] = await Promise.all([businessBySlug(slug), businessListings(slug)]);
  if (!business) notFound();
  return (
    <main className={style.shell}>
      <Link href="/businesses" className={style.back}>← Local businesses</Link>
      <section className={style.hero}>
        <div className={style.heroImg}>
          <Image src={listingImage(business.image)} alt="" fill priority sizes="(max-width: 740px) 100vw, 52vw" />
        </div>
        <div className={style.summary}>
          <div className={style.eyebrow}>{business.location} · {business.is_demo ? "Demo storefront" : "Storefront"}</div>
          <h1>{business.name}</h1>
          <p>{business.description}</p>
          <Link className={style.back} href={`/?location=${encodeURIComponent(business.location)}`}>Explore {business.location} →</Link>
        </div>
      </section>
      <section className={style.section}>
        <h2>Offerings</h2>
        {offerings.length ? <div className={style.cards}>{offerings.map((row) => <Link key={row.slug} className={style.card} href={`/listing/${row.slug}`}>
          <div className={style.cardArt}><Image alt="" src={listingImage(row.image)} fill sizes="(max-width: 740px) 48vw, 30vw" /></div>
          <small>{row.kind} · Ages {row.min_age}–{row.max_age}</small>
          <strong>{row.title}</strong>
          <small>{listingPrice(row.price)}</small>
        </Link>)}</div> : <p>This storefront has no published offerings yet.</p>}
      </section>
    </main>
  );
}
