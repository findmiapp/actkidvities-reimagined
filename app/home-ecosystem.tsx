import Link from "next/link";
import { cache } from "react";
import { ArrowRight, CalendarDays, Gift, MapPin, Store, Bookmark, Sparkles } from "lucide-react";
import { businessBySlug, businessListings, listingImage, listingPrice, listings, listingTime } from "@/lib/discovery";
import { readRegistryExamples } from "@/lib/registry-examples";
import style from "./home-ecosystem.module.css";

const catalog = cache(() => listings());
const calendarDay = new Intl.DateTimeFormat("en-US", { weekday: "short", day: "numeric", timeZone: "America/New_York" });

export async function FamilyPreview() {
  const { items } = await catalog();
  const upcoming = ["quiet-storytime", "junior-science-open-lab", "music-in-the-afternoon"].flatMap((slug) => {
    const event = items.find((listing) => listing.slug === slug);
    return event ? [event] : [];
  });
  const favorite = items.find((listing) => listing.slug === "design-a-marble-machine");
  return <section id="plan" className={style.family} aria-labelledby="home-plan-title">
    <div className={style.copy}>
      <p className={style.kicker}><CalendarDays size={16} aria-hidden /> Family Command Center</p>
      <h2 id="home-plan-title">Make time for good things.</h2>
      <p>Give every child their own interests and age profile. Save an idea today, plan it together tomorrow, and keep the whole family calendar in one place.</p>
      <Link className={style.primary} href="/family">Open family planning <ArrowRight size={17} aria-hidden /></Link>
      <img className={style.familyPhoto} src="/discovery-planning.webp" alt="A family sharing a moment at their kitchen table" width={1000} height={667} />
    </div>
    <div className={style.familyApp} aria-label="Example Family Command Center">
      <header><div><strong>Family plans</strong><span>Example family</span></div><CalendarDays size={21} aria-hidden /></header>
      <div className={style.profileRow}>
        <Link href="/?q=Something+fun+for+a+three-year-old#results"><span className={style.avatarA}>R</span><span><strong>Rowan</strong><small>Age 3</small></span></Link>
        <Link href="/?q=Something+fun+for+a+nine-year-old#results"><span className={style.avatarB}>W</span><span><strong>Wren</strong><small>Age 9</small></span></Link>
        <Link className={style.personal} href="/?q=Something+for+a+three-year-old+and+a+nine-year-old#results"><Sparkles size={15} aria-hidden /> Ideas for both</Link>
      </div>
      <div className={style.familyColumns}>
        <div>
          <h3>Upcoming plans</h3>
          {upcoming.map((event) => <Link className={style.calendarItem} key={event.slug} href={`/family?plan=${event.slug}`}>
            <span className={style.calendarDay}>{event.starts_at ? calendarDay.format(new Date(event.starts_at)) : "Plan"}</span>
            <span><strong>{event.title}</strong><small>{event.starts_at ? listingTime(event.starts_at) : event.location}</small></span>
            <ArrowRight size={14} aria-hidden />
          </Link>)}
        </div>
        <div className={style.savedShelf}>
          <h3><Bookmark size={15} aria-hidden /> Saved for later</h3>
          {favorite && <Link href={`/family?save=${favorite.slug}`}>
            <span>{favorite.kind}</span><strong>{favorite.title}</strong>
            <small>{favorite.location} · {listingPrice(favorite.price)}</small>
          </Link>}
          <Link className={style.subtle} href="/family">See collections <ArrowRight size={13} aria-hidden /></Link>
        </div>
      </div>
    </div>
  </section>;
}

export async function RegistryPreview() {
  const [[example], { items }] = await Promise.all([readRegistryExamples("little-engineer"), catalog()]);
  const bySlug = new Map(items.map((item) => [item.slug, item]));
  const registryItems = (example?.listing_slugs ?? []).flatMap((slug) => {
    const item = bySlug.get(slug);
    return item ? [item] : [];
  });
  return <section id="celebrate" className={style.registry} aria-labelledby="home-celebrate-title">
    <div className={style.copy}>
      <p className={style.kicker}><Gift size={16} aria-hidden /> Universal registries & wishlists</p>
      <h2 id="home-celebrate-title">Give them something to do.</h2>
      <p>Make a list for a birthday, a new baby, a holiday, a learning milestone, or a new favorite thing. Put gifts to unwrap and experiences to share on the very same registry.</p>
      <div className={style.linkRow}>
        <Link className={style.primary} href="/registries">Create a registry <ArrowRight size={17} aria-hidden /></Link>
        <Link className={style.textLink} href="/registries/examples">Browse examples</Link>
      </div>
    </div>
    {example && registryItems.length > 0 && <div className={style.registryApp}>
      <header>
        <div><p>Example {example.kind.toLowerCase()} registry</p><h3>{example.title}</h3></div>
        <span>{registryItems.length} ideas</span>
      </header>
      <ul>
        {registryItems.map((item) => <li key={item.slug}>
          <Link href={`/listing/${item.slug}`}>
            <img src={listingImage(item.image)} alt="" width={52} height={42} loading="eager" />
            <span><strong>{item.title}</strong><small>{item.kind} · {item.location}</small></span>
            <span className={style.price}>{listingPrice(item.price)}</span>
            <ArrowRight size={14} aria-hidden />
          </Link>
        </li>)}
      </ul>
    </div>}
  </section>;
}

export async function ProviderPreview() {
  const [business, offerings] = await Promise.all([
    businessBySlug("little-signal-workshop"),
    businessListings("little-signal-workshop"),
  ]);
  const selections = ["pocket-circuit-lab", "junior-science-open-lab", "design-a-marble-machine"].flatMap((slug) => {
    const offering = offerings.find((item) => item.slug === slug);
    return offering ? [offering] : [];
  });
  return <section id="providers" className={style.provider} aria-labelledby="home-provider-title">
    <div className={style.copy}>
      <p className={style.kicker}><Store size={16} aria-hidden /> Businesses, brands & organizers</p>
      <h2 id="home-provider-title">Meet families where they make plans.</h2>
      <p>Showcase products, classes, events, and experiences in a storefront. Published offerings can appear in Discovery, where families can save them, plan a visit, or add them to a registry.</p>
      <div className={style.linkRow}>
        <Link className={style.primary} href="/studio">Open Provider Studio <ArrowRight size={17} aria-hidden /></Link>
        <Link className={style.textLink} href="/businesses">Browse storefronts</Link>
      </div>
    </div>
    {business && <div className={style.providerApp} aria-label="Example storefront">
      <header>
        <div><span>Example storefront</span><h3>{business.name}</h3><p><MapPin size={14} aria-hidden /> {business.location}</p></div>
        <Link href={`/businesses/${business.slug}`} aria-label={`Visit ${business.name}`}><ArrowRight size={22} aria-hidden /></Link>
      </header>
      <div className={style.providerOfferings}>
        {selections.map((item) => <Link key={item.slug} href={`/listing/${item.slug}`}>
          <span>{item.kind}</span><strong>{item.title}</strong><ArrowRight size={15} aria-hidden />
        </Link>)}
      </div>
    </div>}
  </section>;
}
