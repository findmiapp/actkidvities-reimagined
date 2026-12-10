import Link from "next/link";
import { allBusinesses, listingPrice, listingTime, listings, type Listing } from "@/lib/discovery";
import DiscoveryLive from "./discovery-live";
import SemanticIdeas from "./semantic-ideas";

const locations = ["Brooklyn", "Staten Island", "Manhattan", "Jersey City", "Hoboken", "Bayonne"];
const categories = ["Arts & Crafts", "STEM", "Outdoors", "Sports", "Music", "Food", "Books", "Nature", "Performance", "Play"];
const types = [
  { label: "Activities", value: "Activity", mark: "✳", color: "peach" },
  { label: "Events", value: "Event", mark: "✦", color: "lilac" },
  { label: "Experiences", value: "Experience", mark: "✺", color: "mint" },
  { label: "Products", value: "Product", mark: "✿", color: "lemon" },
  { label: "Birthdays", value: "Birthday", mark: "✧", color: "pink" },
];
const ideas = ["Free this weekend", "Indoor fun for toddlers", "Science gifts", "Birthdays under $300"];
const catalogImages = new Set(["arts", "books", "food", "music", "nature", "outdoors", "performance", "play", "sports", "stem"].map((name) => `/catalog/${name}.webp`));
type Params = Record<string, string | string[] | undefined>;

function value(params: Params, key: string) {
  const input = params[key];
  return typeof input === "string" ? input : "";
}

function featuredListings(items: Listing[], count: number) {
  const categories = new Set<string>();
  const featured: Listing[] = [];

  for (const { value: kind } of types) {
    const match = items.find((item) => item.kind === kind && !categories.has(item.category));
    if (!match) continue;
    featured.push(match);
    categories.add(match.category);
  }

  const extra = items.filter(({ category }) => {
    if (categories.has(category)) return false;
    categories.add(category);
    return true;
  });
  const selected = new Set([...featured, ...extra]);
  return [...selected, ...items.filter((item) => !selected.has(item))].slice(0, count);
}

function catalogImage(image: string) {
  return catalogImages.has(image) ? image : "/catalog/play.webp";
}

function ListingCard({ listing }: { listing: Listing }) {
  return (
    <article className="discovery-card">
      <div className="discovery-card-media">
        <Link href={`/listing/${listing.slug}`} aria-label={`View ${listing.title}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={catalogImage(listing.image)} alt="" loading="lazy" />
        </Link>
        <span className="discovery-card-type">{listing.kind}</span>
        <Link className="discovery-heart" href={`/family?save=${encodeURIComponent(listing.slug)}`} aria-label={`Save ${listing.title}`}>♡</Link>
      </div>
      <div className="discovery-card-copy">
        <p>{listing.location} <span aria-hidden="true">·</span> {listing.category}</p>
        <h3><Link href={`/listing/${listing.slug}`}>{listing.title}</Link></h3>
        {listing.starts_at && <p><time dateTime={listing.starts_at}>{listingTime(listing.starts_at)}</time></p>}
        <div className="discovery-card-meta"><span>Ages {listing.min_age}–{listing.max_age}</span><strong>{listingPrice(listing.price)}</strong></div>
      </div>
    </article>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const query = value(params, "q");
  const browseAll = value(params, "all") === "1";
  const filters = {
    age: value(params, "age"),
    category: value(params, "category"),
    date: value(params, "date"),
    kind: value(params, "kind"),
    location: value(params, "location"),
    maxPrice: value(params, "maxPrice"),
    setting: value(params, "setting"),
    accessibility: value(params, "accessibility"),
  };
  const hasSearch = Boolean(query || Object.values(filters).some(Boolean));
  const showSpotlights = !hasSearch && !browseAll;
  const [{ items, criteria, source }, businesses] = await Promise.all([
    listings(query, filters),
    showSpotlights ? allBusinesses() : Promise.resolve([]),
  ]);
  const fallback = hasSearch && items.length === 0 ? featuredListings((await listings()).items, 4) : [];
  const visibleListings = fallback.length ? fallback : showSpotlights ? featuredListings(items, 8) : items;
  return (
    <div className="discovery">
      {source === "supabase" && <DiscoveryLive />}
      <header className="discovery-header">
        <div className="discovery-width discovery-header-inner">
          <Link className="discovery-logo" href="/" aria-label="Actkidvities Reimagined home"><span className="discovery-logo-mark" aria-hidden="true">✳︎</span><span>actkidvities<small>REIMAGINED</small></span></Link>
          <nav aria-label="Main navigation">
            <Link href="/" aria-current="page">Discover</Link>
            <Link href="/family">My family</Link>
            <Link href="/registries">Registries</Link>
          </nav>
          <Link className="discovery-studio" href="/studio">Provider studio <span aria-hidden="true">→</span></Link>
        </div>
      </header>
      <main>
        <section className="discovery-hero">
          <div className="discovery-width discovery-hero-inner">
            <div className="discovery-hero-copy">
              <p className="discovery-eyebrow"><span aria-hidden="true">✦</span> NYC & NORTH JERSEY</p>
              <h1>Good days<br /> start here<span>.</span></h1>
              <p>Find something to do, somewhere to go, or a gift they’ll love.</p>
              <form className="discovery-search" action="/#results">
                <label className="discovery-sr" htmlFor="discovery-query">Tell us what you’re looking for</label>
                <span className="discovery-lens" aria-hidden="true" />
                <input id="discovery-query" name="q" defaultValue={query} placeholder="Fun under $50 this weekend" maxLength={250} />
                <button type="submit">Search <span aria-hidden="true">→</span></button>
              </form>
              <div className="discovery-ideas" aria-label="Suggested searches">
                {ideas.map((idea) => <Link key={idea} href={`/?q=${encodeURIComponent(idea)}#results`}>{idea}</Link>)}
              </div>
            </div>
            <div className="discovery-hero-visual">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt="Children exploring a sunny garden trail near the Brooklyn Bridge" src="/discovery-hero.webp" fetchPriority="high" width={1400} height={933} />
            </div>
          </div>
        </section>
        <div className="discovery-width">
          <nav className="discovery-types" aria-label="Browse by listing type">
            {types.map(({label, value: kind, mark, color}) => <Link className={filters.kind === kind ? "discovery-type-active" : undefined} key={kind} href={`/?kind=${kind}#results`}><span className={`discovery-type-icon ${color}`} aria-hidden="true">{mark}</span><strong>{label}</strong><span className="discovery-type-arrow" aria-hidden="true">→</span></Link>)}
          </nav>
          <section className="discovery-results" id="results" aria-labelledby="results-title">
            <div className="discovery-results-heading">
              <div>
                <p className="discovery-eyebrow"><span aria-hidden="true">✦</span> {hasSearch ? "DISCOVERY RESULTS" : "THE LOCAL EDIT"}</p>
                <h2 id="results-title">{hasSearch ? (query ? "Search results" : filters.location || filters.category || types.find((type) => type.value === filters.kind)?.label || "Explore nearby") : browseAll ? "All listings" : "Worth making plans for"}</h2>
              </div>
              {hasSearch && <Link href="/#results" className="discovery-clear">Clear search <span aria-hidden="true">×</span></Link>}
            </div>
            <details className="discovery-filters" open={hasSearch && Object.values(filters).some(Boolean)}>
              <summary>Filter by location, age, price & more</summary>
              <form action="/#results">
                {query && <input type="hidden" name="q" value={query} />}
                {filters.kind && <input type="hidden" name="kind" value={filters.kind} />}
                <label>Location<select name="location" defaultValue={filters.location}><option value="">Any location</option>{locations.map((location) => <option key={location}>{location}</option>)}</select></label>
                <label>Category<select name="category" defaultValue={filters.category}><option value="">Any category</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
                <label>Age<input type="number" name="age" defaultValue={filters.age} min={0} max={18} placeholder="Any age" /></label>
                <label>Max price<input type="number" name="maxPrice" defaultValue={filters.maxPrice} min={0} placeholder="Any price" /></label>
                <label>Setting<select name="setting" defaultValue={filters.setting}><option value="">Any setting</option><option>Indoor</option><option>Outdoor</option></select></label>
                <label>Date<input type="date" name="date" defaultValue={filters.date} /></label>
                <label>Accessibility<select name="accessibility" defaultValue={filters.accessibility}><option value="">Any features</option><option>Sensory-friendly</option><option>Wheelchair accessible</option></select></label>
                <button type="submit">Apply filters</button>
              </form>
            </details>
            {criteria.length > 0 && <ul className="discovery-criteria" aria-label="Interpreted search criteria">{criteria.map((criterion, index) => <li key={`${criterion}-${index}`}>{criterion}</li>)}</ul>}
            {hasSearch && <p className="discovery-result-count">{items.length} {items.length === 1 ? "result" : "results"}{query && <> for “{query}”</>}</p>}
            {items.length === 0 && <div className="discovery-empty"><h3>No listings matched</h3><p>Try another neighborhood, a different date, or a wider age range.</p>{fallback.length > 0 && <p><strong>Other ideas nearby</strong></p>}</div>}
            <div className="discovery-grid">{visibleListings.map((listing) => <ListingCard key={listing.slug} listing={listing} />)}</div>
            {source === "supabase" && <SemanticIdeas query={query} filters={filters} />}
            {showSpotlights && items.length > visibleListings.length && <Link className="discovery-all" href="/?all=1#results">Browse all listings <span aria-hidden="true">→</span></Link>}
          </section>
          <section className="discovery-neighborhoods" aria-labelledby="neighborhood-title">
            <h2 id="neighborhood-title">Explore by neighborhood</h2>
            <div>{locations.map((location) => <Link key={location} href={`/?location=${encodeURIComponent(location)}#results`}>{location} <span aria-hidden="true">→</span></Link>)}<Link href="/explore-map">Explore the map <span aria-hidden="true">↗</span></Link></div>
          </section>
          {showSpotlights && businesses.length > 0 && (
            <section className="discovery-businesses" aria-labelledby="businesses-title">
              <div className="discovery-results-heading">
                <h2 id="businesses-title">Meet your local makers</h2>
                <Link className="discovery-clear" href="/businesses">All storefronts <span aria-hidden="true">→</span></Link>
              </div>
              <div className="discovery-business-grid">
                {businesses.slice(0, 3).map((business) => (
                  <Link key={business.slug} href={`/businesses/${business.slug}`} className="discovery-business">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={catalogImage(business.image)} alt="" loading="lazy" />
                    <div><p>{business.location}</p><h3>{business.name}</h3></div>
                    <span aria-hidden="true">→</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
          {showSpotlights && (
            <section className="discovery-planning" aria-labelledby="planning-title">
              <div className="discovery-planning-copy">
                <h2 id="planning-title">Give good ideas a place to go.</h2>
                <p>Save your finds, plan the weekend, or share a wishlist that mixes gifts and experiences.</p>
                <div><Link href="/family">Plan with my family <span aria-hidden="true">→</span></Link><Link href="/registries/examples">Browse registry ideas</Link></div>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/discovery-planning.webp" width={1000} height={667} alt="A family planning together at their kitchen table" loading="lazy" />
            </section>
          )}
        </div>
      </main>
      <footer className="discovery-footer"><div className="discovery-width"><strong>Actkidvities Reimagined</strong><p>Competition demo · Fictional listings and businesses{source === "supabase" ? " · Catalog by Supabase" : ""}</p></div></footer>
    </div>
  );
}
