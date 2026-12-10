import Image from "next/image";
import Link from "next/link";
import { allBusinesses, listingImage } from "@/lib/discovery";
import style from "../catalog.module.css";

export const metadata = { title: "Local businesses" };

export default async function BusinessesPage() {
  const businesses = await allBusinesses();
  return (
    <main className={style.shell}>
      <Link href="/" className={style.back}>← Discover</Link>
      <h1 className={style.directoryTitle}>Local businesses</h1>
      <p className={style.intro}>Explore demonstration storefronts across New York City and Hudson County.</p>
      <div className={style.cards}>
        {businesses.map((business) => <Link href={`/businesses/${business.slug}`} key={business.slug} className={style.card}>
          <div className={style.cardArt}><Image alt="" src={listingImage(business.image)} fill sizes="(max-width: 740px) 48vw, 30vw" /></div>
          <small>{business.location}</small>
          <strong>{business.name}</strong>
        </Link>)}
      </div>
    </main>
  );
}
