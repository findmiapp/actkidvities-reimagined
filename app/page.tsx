import Link from "next/link";
import { allBusinesses, listingPrice, listingTime, listings, type Listing } from "@/lib/discovery";
import DiscoveryLive from "./discovery-live";
import { FamilyPreview, ProviderPreview, RegistryPreview } from "./home-ecosystem";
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
const example = "Free this weekend";
const ideas = [example, "Indoor fun for toddlers", "Science gifts"];
const journeys = [
  { name: "Discover", description: "Find activities, outings and gifts", href: "/?all=1#results", mark: "✦", tone: "yellow" },
  { name: "Plan", description: "Save favorites and make a plan", href: "/family", mark: "◫", tone: "green" },
  { name: "Celebrate", description: "Share a wishlist for any occasion", href: "/registries/examples", mark: "✿", tone: "lavender" },
];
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

function ListingCard({ listing, eager }: { listing: Listing; eager: boolean }) {
  return (
    <article className="discovery-card">
      <div className="discovery-card-media">
        <Link href={`/listing/${listing.slug}`} aria-label={`View ${listing.title}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={catalogImage(listing.image)} alt="" loading={eager ? "eager" : "lazy"} />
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

function SearchForm({ query }: { query: string }) {
  return (
    <form className="discovery-search" action="/#results">
      <label className="discovery-sr" htmlFor="discovery-query">Tell us what you’re looking for</label>
      <span className="discovery-lens" aria-hidden="true" />
      <input id="discovery-query" name="q" defaultValue={query} placeholder="Try “free this weekend”" maxLength={250} />
      <button type="submit">Search <span aria-hidden="true">→</span></button>
    </form>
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
  const showHome = !hasSearch && !browseAll;
  const [{ items, criteria, source }, businesses, sample] = await Promise.all([
    listings(query, filters),
    showHome ? allBusinesses() : Promise.resolve([]),
    showHome ? listings(example) : Promise.resolve(null),
  ]);
  const fallback = hasSearch && items.length === 0 ? featuredListings((await listings()).items, 4) : [];
  const visibleListings = fallback.length ? fallback : showHome ? featuredListings(items, 4) : items;
  const resultsTitle = hasSearch
    ? (query ? "Search results" : filters.location || filters.category || types.find((type) => type.value === filters.kind)?.label || "Explore nearby")
    : browseAll ? "All listings" : "A few ideas to get you going";

  return (
    <div className="discovery editorial-home">
      {source === "supabase" && <DiscoveryLive />}
      <header className="discovery-header">
        <div className="home-shell discovery-header-inner">
          <Link className="discovery-logo" href="/" aria-label="Actkidvities Reimagined home"><span className="discovery-logo-mark" aria-hidden="true">✳︎</span><span>actkidvities<small>REIMAGINED</small></span></Link>
          <nav aria-label="Main navigation">
            <Link href="/" aria-current="page">Discover</Link>
            <Link href="/family">My family</Link>
            <Link href="/registries/examples">Registries</Link>
          </nav>
          <Link className="discovery-studio" href="/studio">Provider studio <span aria-hidden="true">→</span></Link>
        </div>
      </header>
      <main>
        {showHome ? (
          <>
            <section className="home-intro home-shell" aria-labelledby="home-title">
              <div className="home-intro-copy">
                <h1 id="home-title">Everything childhood. <em>All in one place.</em></h1>
                <p>Discover their next adventure, plan family time and create wishlists for every age, interest and occasion.</p>
                <nav className="home-journeys" aria-label="Explore Actkidvities">
                  {journeys.map(({ name, description, href, mark, tone }) => (
                    <Link key={name} href={href}>
                      <span className={tone} aria-hidden="true">{mark}</span>
                      <strong>{name}</strong>
                      <small>{description}</small>
                    </Link>
                  ))}
                </nav>
              </div>
              <figure className="home-hero-photo">
                <img src="/discovery-hero.webp" alt="Children exploring outdoors with the Brooklyn Bridge and New York City skyline behind them" width={1400} height={933} fetchPriority="high" />
              </figure>
              <div className="home-search-preview">
                <div className="home-search-controls">
                <div className="home-preview-header">
                  <h2>What sounds good?</h2>
                  <span>NYC & North Jersey</span>
                </div>
                <SearchForm query="" />
                <div className="discovery-ideas" aria-label="Suggested searches">
                  {ideas.map((idea) => <Link key={idea} href={`/?q=${encodeURIComponent(idea)}#results`}>{idea}</Link>)}
                </div>
                </div>
                {sample && sample.items.length > 0 && (
                  <div className="home-preview-results">
                    <div className="home-preview-caption"><strong>{example}</strong><Link href={`/?q=${encodeURIComponent(example)}#results`}>See results <span aria-hidden="true">→</span></Link></div>
                    {sample.items.slice(0, 2).map((listing) => (
                      <Link href={`/listing/${listing.slug}`} className="home-preview-row" key={listing.slug}>
                        <span className="home-result-mark" aria-hidden="true">{listing.kind === "Event" ? "✦" : "✳"}</span>
                        <span><strong>{listing.title}</strong><small>{listing.location}{listing.starts_at && ` · ${listingTime(listing.starts_at)}`}</small></span>
                        <b>{listingPrice(listing.price)}</b>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </section>
            <div className="home-shell home-ecosystem">
              <FamilyPreview />
              <RegistryPreview />
              <ProviderPreview />
            </div>
          </>
        ) : (
          <section className="home-search-page home-shell" aria-label="Search discovery">
            <h1>Explore nearby</h1>
            <SearchForm query={query} />
            <div className="discovery-ideas" aria-label="Suggested searches">
              {ideas.map((idea) => <Link key={idea} href={`/?q=${encodeURIComponent(idea)}#results`}>{idea}</Link>)}
            </div>
          </section>
        )}
        <div className="home-shell">
          <section className="discovery-results" id="results" aria-labelledby="results-title">
            <div className="discovery-results-heading">
              <div>
                {showHome && <p className="discovery-eyebrow">THE LOCAL EDIT</p>}
                <h2 id="results-title">{resultsTitle}</h2>
              </div>
              {hasSearch && <Link href="/?all=1#results" className="discovery-clear">Clear search <span aria-hidden="true">×</span></Link>}
              {showHome && items.length > visibleListings.length && <Link className="discovery-clear home-browse-link" href="/?all=1#results">Browse all listings <span aria-hidden="true">→</span></Link>}
            </div>
            <nav className="discovery-types" aria-label="Browse by listing type">
              {types.map(({label, value: kind, mark, color}) => <Link className={filters.kind === kind ? "discovery-type-active" : undefined} key={kind} href={`/?kind=${kind}#results`}><span className={`discovery-type-icon ${color}`} aria-hidden="true">{mark}</span><strong>{label}</strong><span className="discovery-type-arrow" aria-hidden="true">→</span></Link>)}
            </nav>
            <details className="discovery-filters" open={hasSearch && Object.values(filters).some(Boolean)}>
              <summary>Filter by location, age, price & more</summary>
              <form action="/#results">
                {query && <input type="hidden" name="q" value={query} />}
                {filters.kind && <input type="hidden" name="kind" value={filters.kind} />}
                {browseAll && <input type="hidden" name="all" value="1" />}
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
            <div className="discovery-grid">{visibleListings.map((listing) => <ListingCard key={listing.slug} listing={listing} eager={showHome} />)}</div>
            {source === "supabase" && <SemanticIdeas query={query} filters={filters} />}
          </section>
          <section className="discovery-neighborhoods" aria-labelledby="neighborhood-title">
            <h2 id="neighborhood-title">Explore by neighborhood</h2>
            <div>{locations.map((location) => <Link key={location} href={`/?location=${encodeURIComponent(location)}#results`}>{location} <span aria-hidden="true">→</span></Link>)}<Link href="/explore-map">Explore the map <span aria-hidden="true">→</span></Link></div>
          </section>
          {showHome && businesses.length > 0 && (
            <section className="discovery-businesses" aria-labelledby="businesses-title">
              <div className="discovery-results-heading">
                <h2 id="businesses-title">Meet your local makers</h2>
                <Link className="discovery-clear" href="/businesses">All storefronts <span aria-hidden="true">→</span></Link>
              </div>
              <div className="discovery-business-grid">
                {businesses.slice(0, 3).map((business) => (
                  <Link key={business.slug} href={`/businesses/${business.slug}`} className="discovery-business">
                    <span className="home-business-mark" aria-hidden="true">✳︎</span>
                    <div><p>{business.location}</p><h3>{business.name}</h3></div>
                    <span aria-hidden="true">→</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
      <footer className="discovery-footer"><div className="home-shell"><strong>Actkidvities Reimagined</strong><p>Post-competition development · Fictional listings and businesses{source === "supabase" ? " · Catalog by Supabase" : " · Fixture catalog"}</p></div></footer>
    </div>
  );
}
