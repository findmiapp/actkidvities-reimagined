import Image from "next/image";
import Link from "next/link";
import { allBusinesses, businessLocations, listingImage, listingPrice, listings } from "@/lib/discovery";
import catalogStyle from "../catalog.module.css";
import style from "./map.module.css";

export const metadata = { title: "Explore the neighborhood map" };

const scope = { west: -74.25, south: 40.54, east: -73.87, north: 40.83 };

function mapView(point?: { lat: number; lon: number }) {
  if (!point) return scope;
  return { west: point.lon - .023, south: point.lat - .016, east: point.lon + .023, north: point.lat + .016 };
}

interface PageProps {
  searchParams: Promise<{ location?: string | string[] }>;
}

export default async function NeighborhoodMap({ searchParams }: PageProps) {
  const { location } = await searchParams;
  const [venues, businesses] = await Promise.all([businessLocations(), allBusinesses()]);
  const neighborhoods = [...new Set(venues.map((venue) => venue.area))].sort();
  const selected = typeof location === "string" && neighborhoods.includes(location) ? location : undefined;
  const address = venues.find((venue) => venue.area === selected && venue.latitude !== null && venue.longitude !== null);
  const point = address && address.latitude !== null && address.longitude !== null
    ? { lat: address.latitude, lon: address.longitude }
    : undefined;
  const { west, south, east, north } = mapView(point);
  const query = new URLSearchParams({ bbox: [west, south, east, north].join(","), layer: "mapnik" });
  if (point) query.set("marker", [point.lat, point.lon].join(","));
  const mapHref = "https://www.openstreetmap.org/export/embed.html?" + query.toString();
  const { items } = await listings("", { location: selected });
  const counts = items.reduce((totals, listing) => totals.set(listing.location, (totals.get(listing.location) ?? 0) + 1), new Map<string, number>());
  const visibleBusinesses = businesses.filter((business) => !selected || business.location === selected);

  return (
    <main className={catalogStyle.shell}>
      <Link href="/#neighborhood-title" className={catalogStyle.back}>← Explore neighborhoods</Link>
      <h1 className={catalogStyle.directoryTitle}>Neighborhood map</h1>
      <p className={catalogStyle.intro}>Select an area to see its local activities and storefronts.</p>
      <nav aria-label="Map areas" className={style.areas}>
        <Link scroll={false} href="/explore-map" aria-current={!selected ? "page" : undefined}>All neighborhoods</Link>
        {neighborhoods.map((area) => <Link key={area} scroll={false} href={`/explore-map?location=${encodeURIComponent(area)}`}
          aria-current={area === selected ? "page" : undefined}>{area}{!selected && counts.get(area) ? ` · ${counts.get(area)}` : ""}</Link>)}
      </nav>
      <div className={style.layout}>
        <div>
          <iframe title={selected ? `Street map of ${selected}` : "Street map of New York City and Hudson County"}
            src={mapHref} className={style.frame} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
          <p className={style.credits}>Locations are approximate. © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></p>
        </div>
        <aside className={style.storefronts} aria-labelledby="local-storefronts">
          <h2 id="local-storefronts">{selected ?? "Local storefronts"}</h2>
          <p>{items.length} {items.length === 1 ? "listing" : "listings"} in {selected ?? "these neighborhoods"}</p>
          <ul>{visibleBusinesses.map((business) => <li key={business.slug}>
            <Link href={`/businesses/${business.slug}`}>{business.name}<span>{business.location}</span></Link>
          </li>)}</ul>
          <Link href={selected ? `/?location=${encodeURIComponent(selected)}#results` : "/?all=1#results"} className={catalogStyle.secondary}>
            View all matching listings
          </Link>
        </aside>
      </div>
      <section className={catalogStyle.section} aria-labelledby="map-listings">
        <h2 id="map-listings">{selected ? `To do in ${selected}` : "Explore the area"}</h2>
        <div className={catalogStyle.cards}>{items.slice(0, 6).map((row) => <Link key={row.slug} className={catalogStyle.card} href={`/listing/${row.slug}`}>
          <div className={catalogStyle.cardArt}>
            <Image alt="" src={listingImage(row.image)} fill sizes="(max-width: 740px) 48vw, 30vw" />
          </div>
          <small>{row.kind} · {row.location}</small>
          <strong>{row.title}</strong>
          <small>{listingPrice(row.price)}</small>
        </Link>)}</div>
      </section>
    </main>
  );
}
