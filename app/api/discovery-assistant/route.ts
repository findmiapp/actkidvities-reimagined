import { listingPrice, listings, listingTime, type Listing } from "@/lib/discovery";

const option = (row: Listing) => ({
  slug: row.slug,
  title: row.title,
  kind: row.kind,
  location: row.location,
  ages: `${row.min_age}–${row.max_age}`,
  price: listingPrice(row.price),
  schedule: row.starts_at ? listingTime(row.starts_at) : null,
});

export async function POST(request: Request) {
  let prompt: unknown;
  try {
    const body = await request.text();
    if (body.length > 1600) return Response.json({ error: "Please use a shorter search." }, { status: 413 });
    prompt = JSON.parse(body)?.prompt;
  } catch {
    return Response.json({ error: "Please enter a search." }, { status: 400 });
  }

  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 250) {
    return Response.json({ error: "Enter an idea in 250 characters or fewer." }, { status: 400 });
  }

  const result = await listings(prompt.trim());
  const exact = result.items.slice(0, 3);
  const other: Listing[] = [];
  if (exact.length < 3) {
    const nearby = new Set(exact.map((row) => row.location));
    for (const criterion of result.criteria) nearby.add(criterion);
    const { items } = await listings();
    const excluded = new Set(exact.map((row) => row.slug));
    other.push(...items.filter((row) => !excluded.has(row.slug))
      .sort((a, b) => Number(nearby.has(b.location)) - Number(nearby.has(a.location)))
      .slice(0, 3 - exact.length));
  }

  return Response.json({
    criteria: result.criteria,
    matches: exact.map(option),
    alternatives: other.map(option),
  }, { headers: { "Cache-Control": "no-store" } });
}
