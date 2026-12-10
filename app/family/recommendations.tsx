import Link from "next/link";
import { listingPrice, listings } from "@/lib/discovery";

export default async function FamilyRecommendations({ ages, neighborhood, saved }: {
  ages: number[];
  neighborhood?: string;
  saved: string[];
}) {
  const uniqueAges = [...new Set(ages)];
  if (!uniqueAges.length && !neighborhood) return null;
  const query = uniqueAges.map((age) => `${age}-year-old`).join(" and ");
  const { items } = await listings(query, { location: neighborhood });
  const suggestions = items.filter((listing) => !saved.includes(listing.slug)).slice(0, 3);
  if (!suggestions.length) return null;

  return <section className="ak-panel">
    <h2>Ideas for your family</h2>
    <p>{[neighborhood, uniqueAges.length ? `Ages ${uniqueAges.join(" & ")}` : ""].filter(Boolean).join(" · ")}</p>
    <ul className="ak-workspace-list">
      {suggestions.map((listing) => <li key={listing.slug}>
        <Link href={`/listing/${listing.slug}`}>{listing.title}</Link>
        <small>{listing.kind} · {listingPrice(listing.price)}</small>
      </li>)}
    </ul>
  </section>;
}
