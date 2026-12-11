import catalog from "./demo-catalog.json";

export interface Listing {
  slug: string;
  title: string;
  kind: string;
  description: string;
  category: string;
  location: string;
  price: number;
  min_age: number;
  max_age: number;
  setting: string;
  accessibility: string[];
  interests: string[];
  available: boolean;
  starts_at: string | null;
  image: string;
  business_slug: string | null;
  capacity: number | null;
  published: boolean;
}

interface Business {
  slug: string;
  name: string;
  description: string;
  location: string;
  image: string;
  is_demo: boolean;
}

interface Review {
  attribution: string;
  body: string;
  stars: number;
}

export interface SearchFilters {
  location?: string;
  category?: string;
  kind?: string;
  age?: string | number;
  maxPrice?: string | number;
  setting?: string;
  accessibility?: string;
  date?: string;
}

interface SearchConstraints {
  location?: string;
  category?: string;
  kind?: string;
  setting?: string;
  accessibility?: string;
  maxPrice?: number;
  strictPrice?: number;
  capacity?: number;
  ages?: number[];
  start?: string;
  end?: string;
}

const serviceUrl = process.env.NEXT_PUBLIC_DISCOVERY_SUPABASE_URL;
const publicKey = process.env.NEXT_PUBLIC_DISCOVERY_SUPABASE_PUBLISHABLE_KEY;
const locationNames = ["Brooklyn", "Staten Island", "Manhattan", "Jersey City", "Hoboken", "Bayonne"];
const kinds = ["Activity", "Event", "Experience", "Product", "Birthday"];
const settings = ["Indoor", "Outdoor", "Either"];
const accessibilityOptions = ["Sensory-friendly", "Wheelchair accessible"];
const cityZone = "America/New_York";
const easternOffset = new Intl.DateTimeFormat("en-US", { timeZone: cityZone, timeZoneName: "longOffset" });
const displayDate = new Intl.DateTimeFormat("en-US", { timeZone: cityZone, month: "short", day: "numeric" });
const displayTime = new Intl.DateTimeFormat("en-US", { timeZone: cityZone, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2, minimumFractionDigits: 0 });

export const listingPrice = (price: number) => price === 0 ? "Free" : money.format(price);
export const listingTime = (startsAt: string) => displayTime.format(new Date(startsAt));
export const listingImage = (image: string) => /^\/catalog\/[a-z-]+\.webp$/.test(image) ? image : "/catalog/play.webp";

const listingColumns = "slug,title,kind,description,category,location,price,min_age,max_age,setting,accessibility,interests,available,starts_at,image,business_slug,capacity,published";
const businessColumns = "slug,name,description,location,image,is_demo";

async function discoveryRequest<T>(path: string, body?: object): Promise<T | undefined> {
  if (!serviceUrl || !publicKey) return;
  try {
    const response = await fetch(new URL("/rest/v1/" + path, serviceUrl), {
      method: body ? "POST" : "GET",
      headers: { apikey: publicKey, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    });
    if (response.ok) return await response.json() as T;
    console.error("Discovery database returned HTTP", response.status);
  } catch {
    console.error("Discovery database could not be reached");
  }
}

const numbers = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];

const synonyms: Record<string, string[]> = {
  educational: ["science", "learning", "stem", "bookbinding", "engineering", "reading", "nature"],
  learning: ["educational", "science", "stem", "reading"],
  lego: ["bricks", "building"],
  legoes: ["lego", "bricks"],
  crafts: ["clay", "art", "painting", "making", "pottery"],
  painting: ["art", "pottery", "paint"],
  science: ["stem", "experiment", "circuit", "engineering"],
  cooking: ["kitchen", "baking", "pizza"],
  storytime: ["reading", "books", "picture"],
  nature: ["outdoors", "parks", "wildlife", "plants"],
  walk: ["trail", "hike", "ramble"],
  dancing: ["dance", "music", "movement"],
  theater: ["puppets", "performance", "show"],
  sensory: ["quiet", "gentle", "relaxed", "calm"],
};

const ignoredWords = new Set(
  "i am we are want looking find show something anything fun good suitable could can my for the a an to us with that in at is some of near around from and or both by would should do what this there playtime class classes activities activity camp outing outings idea ideas children child kids kid family families parent parents birthday party parties venues venue gift gifts holiday christmas a.m p.m ages age year years old under over within between price budget dollars less than up max maximum free indoor indoors outside outdoor outdoors rainy rain raining accessibility need needs sensitivities friendly saturday sunday friday monday tuesday wednesday thursday tonight weekend next today tomorrow morning afternoon evening available availability around want love loves when it who enjoy experience experiences event events product products".split(" "),
);

function option(value: string | undefined, values: string[]) {
  return values.find((entry) => entry.toLowerCase() === value?.trim().toLowerCase());
}

function finiteNumber(value: string | number | undefined, max: number) {
  if (value === undefined || (typeof value === "string" && !/^\d+(?:\.\d+)?$/.test(value.trim()))) return;
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 && numeric <= max ? numeric : undefined;
}

function addDays(value: string, days: number) {
  const date = new Date(value + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function calendarDate(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: cityZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  return [get("year"), get("month"), get("day")].join("-");
}

function localHour(day: string, hour: number) {
  const wallTime = day + "T" + String(hour).padStart(2, "0") + ":00:00";
  const offsetAt = (date: Date) => easternOffset.formatToParts(date)
    .find((part) => part.type === "timeZoneName")?.value.replace("GMT", "") || "-05:00";
  const first = new Date(wallTime + offsetAt(new Date(wallTime + "Z")));
  return new Date(wallTime + offsetAt(first)).toISOString();
}

function searchDays(dateOption: string | undefined, query: string, currentDate: Date) {
  const today = calendarDate(currentDate);
  const weekday = new Date(today + "T12:00:00Z").getUTCDay();
  const explicitDate = dateOption || query.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  const parsedDate = explicitDate && /^\d{4}-\d{2}-\d{2}$/.test(explicitDate) ? new Date(explicitDate) : null;
  if (parsedDate && Number.isFinite(parsedDate.valueOf()) && parsedDate.toISOString().slice(0, 10) === explicitDate) {
    return { first: explicitDate, last: explicitDate, label: "" };
  }
  if (explicitDate) return { invalid: true } as const;
  if (query.includes("weekend")) {
    const toSaturday = weekday === 0 && !query.includes("next weekend") ? -1 : (6 - weekday + 7) % 7;
    const shift = query.includes("next weekend") && weekday !== 0 ? 7 : 0;
    const first = addDays(today, toSaturday + shift);
    return { first, last: addDays(first, 1), label: query.includes("next weekend") ? "Next weekend" : "This weekend" };
  }
  if (/\btomorrow\b/.test(query)) {
    const next = addDays(today, 1);
    return { first: next, last: next, label: "Tomorrow" };
  }
  if (/\b(today|tonight)\b/.test(query)) return { first: today, last: today, label: "Today" };
  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const named = days.findIndex((day) => new RegExp("\\b" + day + "\\b").test(query));
  if (named >= 0) {
    const next = addDays(today, (named - weekday + 7) % 7);
    return { first: next, last: next, label: days[named][0].toUpperCase() + days[named].slice(1) };
  }
}

const ageSuffix = "(?:years?[ -]?olds?|yo)";
const ageList = "\\d{1,2}(?:\\s*(?:,\\s*(?:and\\s+)?|[-&]|and\\b|to\\b)\\s*\\d{1,2})*";
const ageExpressions = new RegExp(`\\b(?:ages?\\s+(${ageList})|(${ageList})[ -]?${ageSuffix})\\b`, "g");
const ageBounds = new RegExp(`\\b(?:(?:ages?|kids|children|child)\\s+under\\s+(\\d{1,2})\\b|under\\s+(\\d{1,2})[ -]?${ageSuffix}\\b)`, "g");
const budgetExpressions = /\b(under|less than|below|within|up to|at most|no more than|max(?:imum)?|budget(?: of)?)\s*(\$\s*)?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(?![\d,.]\d|\d)/g;
const nonPriceSuffix = /^\s*(?:-\s*)?(?:years?|months?|yo|kids|children|people|guests|participants)\b/;

function readBudgets(text: string, explicitMax: string | number | undefined) {
  let maxPrice = finiteNumber(explicitMax, 100000);
  let strictPrice: number | undefined;
  if (/\bfree\b/.test(text)) maxPrice = 0;
  for (const found of text.matchAll(budgetExpressions)) {
    const [matched, modifier, currency, amount] = found;
    const before = text.slice(0, found.index);
    const after = text.slice(found.index + matched.length);
    if (!currency && (nonPriceSuffix.test(after) || /\b(?:ages?|kids|children|child)\s*$/.test(before))) continue;
    const value = finiteNumber(amount.replaceAll(",", ""), 100000);
    if (value === undefined) continue;
    if (modifier === "under" || modifier === "less than" || modifier === "below") {
      strictPrice = Math.min(strictPrice ?? Infinity, value);
    } else {
      maxPrice = Math.min(maxPrice ?? Infinity, value);
    }
  }
  return { maxPrice, strictPrice };
}

export function interpretSearch(query: string, filters: SearchFilters = {}, currentDate = new Date()) {
  const text = query.slice(0, 350).toLowerCase().replace(/[’–—]/g, (symbol) => symbol === "’" ? "'" : "-")
    .replace(new RegExp("\\b(" + numbers.join("|") + ")\\b", "g"), (value) => String(numbers.indexOf(value)));
  const constraints: SearchConstraints = {};
  const criteria: string[] = [];

  constraints.location = option(filters.location, locationNames) ?? locationNames.find((place) => new RegExp(`\\b${place.toLowerCase()}\\b`).test(text));
  constraints.category = option(filters.category, catalog.categories.map((category) => category.name));
  constraints.kind = option(filters.kind, kinds);
  if (!constraints.kind) {
    if (/\bbirthdays?\b/.test(text) && !/\bgifts?\b/.test(text)) constraints.kind = "Birthday";
    else if (/\b(gifts?|products?|kit)\b/.test(text)) constraints.kind = "Product";
    else if (/\bevents?\b/.test(text)) constraints.kind = "Event";
    else if (/\bexperiences?\b/.test(text)) constraints.kind = "Experience";
    else if (/\b(classes|class|workshops?)\b/.test(text)) constraints.kind = "Activity";
  }
  constraints.setting = option(filters.setting, settings);
  if (!constraints.setting) {
    if (/\b(indoors?|rain|rainy|raining)\b/.test(text)) constraints.setting = "Indoor";
    else if (/\b(outdoors?|outside|open-air)\b/.test(text)) constraints.setting = "Outdoor";
  }
  if (constraints.setting === "Either") delete constraints.setting;
  constraints.accessibility = option(filters.accessibility, accessibilityOptions);
  if (!constraints.accessibility) {
    if (/\b(sensory|low[- ]stimulus|gentle volume)\b/.test(text)) constraints.accessibility = "Sensory-friendly";
    else if (/\b(wheelchair|step[- ]free)\b/.test(text)) constraints.accessibility = "Wheelchair accessible";
  }

  const ages = [...text.matchAll(ageBounds)].flatMap((match) => {
    const exclusive = Number(match[1] ?? match[2]);
    return exclusive > 0 && exclusive <= 19 ? [0, exclusive - 1] : [];
  });
  const withoutAgeBounds = text.replace(ageBounds, " ");
  for (const match of withoutAgeBounds.matchAll(ageExpressions)) {
    ages.push(...(match[1] ?? match[2]).split(/\D+/).map(Number));
  }
  if (/\b(toddlers?)\b/.test(text)) ages.push(2);
  if (/\b(baby|babies|infants?)\b/.test(text)) ages.push(0);
  if (/\b(preschoolers?)\b/.test(text)) ages.push(4);
  if (/\b(teens?|teenagers?)\b/.test(text)) ages.push(14);
  const ageChoice = finiteNumber(filters.age, 18);
  if (ageChoice !== undefined) ages.push(ageChoice);
  if (ages.length) constraints.ages = [...new Set(ages.filter((age) => age <= 18))].sort((left, right) => left - right);

  Object.assign(constraints, readBudgets(text, filters.maxPrice));
  const group = text.match(/\b(?:for|group of|capacity)\s+(\d{1,2})\s*(?:kids|children|people|guests|participants)\b/);
  if (group) constraints.capacity = Number(group[1]);

  const days = searchDays(filters.date, text, currentDate);
  if (days && "invalid" in days) {
    // Both retrieval paths apply a half-open date interval.
    constraints.start = currentDate.toISOString();
    constraints.end = constraints.start;
    criteria.push("Invalid date");
  } else if (days) {
    const time = text.match(/\b(morning|afternoon|evening|tonight)\b/)?.[1];
    const startHour = time === "morning" ? 6 : time === "afternoon" ? 12 : time ? 17 : 0;
    const endHour = time === "morning" ? 12 : time === "afternoon" ? 17 : 0;
    constraints.start = localHour(days.first, startHour);
    constraints.end = localHour(endHour ? days.last : addDays(days.last, 1), endHour);
    if (constraints.start < currentDate.toISOString()) constraints.start = currentDate.toISOString();
    criteria.push([days.label || displayDate.format(new Date(localHour(days.first, 0))), time].filter(Boolean).join(" "));
  }

  for (const key of ["location", "category", "kind", "setting", "accessibility"] as const) {
    if (constraints[key]) criteria.push(constraints[key]);
  }
  if (constraints.ages?.length) criteria.push("Ages " + constraints.ages.join(" & "));
  if (constraints.capacity) criteria.push("Group of " + constraints.capacity);
  if (constraints.maxPrice === 0) criteria.push("Free");
  else if (constraints.strictPrice !== undefined && constraints.strictPrice <= (constraints.maxPrice ?? Infinity)) {
    criteria.push("Under " + listingPrice(constraints.strictPrice));
  } else if (constraints.maxPrice !== undefined) criteria.push("Up to " + listingPrice(constraints.maxPrice));

  const content = locationNames.reduce((rest, location) => rest.replaceAll(location.toLowerCase(), " "),
    withoutAgeBounds.replace(ageExpressions, " "));
  const words = [...new Set(content.match(/[a-z]{2,}/g)?.filter((word) => !ignoredWords.has(word)
    && !["toddler", "toddlers", "baby", "babies", "infants", "infant", "preschooler", "preschoolers", "teen", "teens", "teenager", "teenagers", "people", "participants", "guests", "wheelchair", "step", "low", "stimulus"].includes(word)) ?? [])]
    .slice(0, 12);
  const terms = words.flatMap((word) => [word, ...(synonyms[word] ?? [])]).join(" ").slice(0, 200);
  return { constraints, criteria, words, terms };
}

function matches(row: Listing, filter: SearchConstraints) {
  const start = row.starts_at ? Date.parse(row.starts_at) : null;
  if (!row.published || !row.available) return false;
  if (filter.location && row.location !== filter.location) return false;
  if (filter.category && row.category !== filter.category) return false;
  if (filter.kind && row.kind !== filter.kind) return false;
  if (filter.setting && row.setting !== filter.setting && row.setting !== "Either") return false;
  if (filter.accessibility && !row.accessibility.includes(filter.accessibility)) return false;
  if (filter.maxPrice !== undefined && row.price > filter.maxPrice) return false;
  if (filter.strictPrice !== undefined && row.price >= filter.strictPrice) return false;
  if (filter.capacity !== undefined && (row.capacity ?? 0) < filter.capacity) return false;
  if (filter.start && (start === null || start < Date.parse(filter.start))) return false;
  if (filter.end && (start === null || start >= Date.parse(filter.end))) return false;
  return filter.ages?.every((age) => row.min_age <= age && row.max_age >= age) ?? true;
}

function lexicalScore(row: Listing, words: string[]) {
  const title = row.title.toLowerCase();
  const tags = row.interests.map((interest) => interest.toLowerCase());
  const text = [row.description, row.category, ...row.accessibility].join(" ").toLowerCase();
  return words.reduce((sum, word) => {
    const stem = word.replace(/s$/, "");
    if (tags.includes(word) || title.includes(stem)) return sum + 8;
    if (text.includes(stem)) return sum + 5;
    return sum + ((synonyms[word] ?? []).some((similar) => tags.includes(similar) || title.includes(similar) || text.includes(similar)) ? 2 : 0);
  }, 0);
}

export async function listings(query = "", filters: SearchFilters = {}): Promise<{ items: Listing[]; criteria: string[]; source: "supabase" | "demo" }> {
  const { constraints, criteria, words, terms } = interpretSearch(query, filters);
  const database = await discoveryRequest<Array<Listing & { rank?: number }>>("rpc/search_catalog", {
    terms, filters: constraints,
  });
  const rows: Array<Listing & { rank?: number }> = database ?? catalog.listings;
  const ranked = rows.filter((row) => matches(row, constraints))
    .map((row) => ({ row, score: lexicalScore(row, words) + (row.rank ?? 0) }))
    .filter(({ score }) => !words.length || score > 0);
  if (words.length) ranked.sort((left, right) => right.score - left.score);
  return { items: ranked.map(({ row }) => row), criteria, source: database ? "supabase" : "demo" };
}

const safeSlug = (slug: string) => /^[a-z0-9][a-z0-9-]{0,120}$/.test(slug);

export async function listingBySlug(slug: string): Promise<Listing | undefined> {
  if (!safeSlug(slug)) return;
  const rows = await discoveryRequest<Listing[]>(`listings?select=${listingColumns}&slug=eq.${slug}&published=eq.true&limit=1`);
  return rows ? rows[0] : catalog.listings.find((row) => row.slug === slug && row.published);
}

export async function businessBySlug(slug: string): Promise<Business | undefined> {
  if (!safeSlug(slug)) return;
  const rows = await discoveryRequest<Business[]>(`businesses?select=${businessColumns}&slug=eq.${slug}&limit=1`);
  return rows ? rows[0] : catalog.businesses.find((row) => row.slug === slug);
}

export async function allBusinesses() {
  return await discoveryRequest<Business[]>(`businesses?select=${businessColumns}&order=name&limit=100`) ?? catalog.businesses;
}

export async function businessListings(slug: string) {
  if (!safeSlug(slug)) return [];
  const rows = await discoveryRequest<Listing[]>(`listings?select=${listingColumns}&business_slug=eq.${slug}&published=eq.true&limit=30`);
  return rows ?? catalog.listings.filter((row) => row.business_slug === slug && row.published);
}

export async function listingReviews(slug: string) {
  if (!safeSlug(slug)) return [];
  return await discoveryRequest<Review[]>(`reviews?select=attribution,body,stars&listing_slug=eq.${slug}&limit=5`)
    ?? catalog.reviews.filter((row) => row.listing_slug === slug);
}

interface BusinessLocation {
  slug: string;
  business_slug: string;
  area: string;
  venue: string;
  latitude: number | null;
  longitude: number | null;
}

export async function businessLocations() {
  return await discoveryRequest<BusinessLocation[]>(
    "business_locations?select=slug,business_slug,area,venue,latitude,longitude&order=area&limit=200",
  ) ?? catalog.business_locations;
}
