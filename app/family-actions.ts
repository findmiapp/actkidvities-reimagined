"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { discoveryWriter, familyClient, familyContext } from "@/lib/family";
import { listingBySlug } from "@/lib/discovery";
import { claimDemoSession } from "@/lib/demo-pool";
import { customCollectionId, customCollectionName, defaultCollections } from "@/lib/collection-input";
import { registryDescription, registryItemOptions } from "@/lib/registry-input";

const neighborhoods = ["Brooklyn", "Staten Island", "Manhattan", "Jersey City", "Hoboken", "Bayonne"];
const registryTypes = ["Birthday", "Holiday", "General wishlist", "Baby registry", "Educational wishlist", "Experience wishlist"];
const childNames = ["Juniper", "Milo", "Clover", "River", "Indigo", "Wren", "Poppy", "Sage", "Rowan", "Fern"];

const offeringTemplates = ["activity", "event", "experience", "product", "birthday"];

function value(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

function slugValue(form: FormData, key: string) {
  const slug = value(form, key);
  return /^[a-z0-9-]{1,100}$/.test(slug) ? slug : "";
}

function registryId(form: FormData) {
  const id = value(form, "registry");
  return /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id) ? id : "";
}

function go(route: string, status: "saved" | "error" | "unavailable"): never {
  revalidatePath(route);
  redirect(route + (route.includes("?") ? "&" : "?") + "status=" + status);
}

export async function startDemo(form: FormData) {
  const requested = value(form, "next");
  const route = /^\/(?:family|registries|studio)(?:\?(?:save|plan|listing)=[a-z0-9-]{1,100})?$/.test(requested)
    ? requested
    : "/family";
  const client = await familyClient();
  if (!client) go(route, "unavailable");
  if (!client) return;
  const { data: { user } } = await client.auth.getUser();
  if (user) redirect(route);
  const { data, error } = await client.auth.signInAnonymously();
  if (data.user && !error) redirect(route);
  if (error?.code === "anonymous_provider_disabled") {
    const seat = route.startsWith("/studio") ? "provider" : "family";
    if (await claimDemoSession(client, seat)) redirect(route);
    go(route, "unavailable");
  }
  go(route, "error");
}

export async function saveProfile(form: FormData) {
  const context = await familyContext();
  if (!context?.user) return go("/family", "error");
  const neighborhood = value(form, "neighborhood");
  if (!neighborhoods.includes(neighborhood)) return go("/family", "error");
  const { error } = await context.client.from("family_profiles").upsert({
    owner_id: context.user.id,
    display_name: "The Demo Family",
    neighborhood
  });
  go("/family", error ? "error" : "saved");
}

export async function addChild(form: FormData) {
  const context = await familyContext();
  if (!context?.user) return go("/family", "error");
  const name = value(form, "child");
  const age = Number(value(form, "age"));
  if (!childNames.includes(name) || !Number.isInteger(age) || age < 0 || age > 17) return go("/family", "error");
  const { error } = await context.client.from("fictional_children").upsert(
    { owner_id: context.user.id, display_name: name, age },
    { onConflict: "owner_id,display_name" }
  );
  go("/family", error ? "error" : "saved");
}

export async function createFamilyCollection(form: FormData) {
  const selected = slugValue(form, "listing");
  const route = selected ? "/family?save=" + selected : "/family";
  const context = await familyContext();
  const name = customCollectionName(form.get("name"));
  if (!context?.user || !name) return go(route, "error");
  const { error } = await context.client.from("family_collections").insert({
    owner_id: context.user.id,
    name,
  });
  go(route, error ? "error" : "saved");
}

export async function saveListing(form: FormData) {
  const context = await familyContext();
  if (!context?.user) return go("/family", "error");
  const listing = await listingBySlug(slugValue(form, "listing"));
  if (!listing) return go("/family", "error");
  const kind = value(form, "intent") === "planned" ? "planned" : "saved";
  const date = value(form, "date");
  if (kind === "planned" && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return go("/family", "error");
  const requestedCollection = value(form, "collection");
  const collectionId = kind === "saved" ? customCollectionId(requestedCollection) : undefined;
  let collection = defaultCollections.includes(requestedCollection) && kind === "saved"
    ? requestedCollection : defaultCollections[0];
  if (collectionId) {
    const { data, error } = await context.client.from("family_collections").select("name")
      .eq("id", collectionId).eq("owner_id", context.user.id).maybeSingle();
    if (error || !data) return go("/family?save=" + listing.slug, "error");
    collection = data.name;
  } else if (requestedCollection.startsWith("custom:")) {
    return go("/family", "error");
  }
  const { error } = await context.client.from("family_items").upsert({
    owner_id: context.user.id,
    listing_slug: listing.slug,
    listing_title: listing.title,
    kind,
    planned_for: kind === "planned" ? date : null,
    collection_id: collectionId ?? null,
    collection
  });
  go("/family", error ? "error" : "saved");
}

export async function createOrEditRegistry(form: FormData) {
  const context = await familyContext();
  if (!context?.user) return go("/registries", "error");
  const title = value(form, "title").slice(0, 80);
  const kind = value(form, "kind");
  const registry = registryId(form);
  const previousRoute = registry ? "/registries?registry=" + registry : "/registries";
  if (form.has("registry") && !registry) return go(previousRoute, "error");
  if (!title || !registryTypes.includes(kind)) return go("/registries", "error");
  const description = form.has("description") ? registryDescription(form.get("description")) : undefined;
  if (description === null) return go(previousRoute, "error");
  const row = {
    title, kind, is_public: value(form, "visibility") === "public",
    ...(description !== undefined ? { description } : {}),
  };
  const query = context.client.from("registries");
  const result = registry
    ? await query.update(row).eq("id", registry).eq("owner_id", context.user.id).select("id").maybeSingle()
    : await query.insert({ ...row, owner_id: context.user.id }).select("id").single();
  const pending = slugValue(form, "listing");
  const destination = result.data ? "/registries?registry=" + result.data.id + (pending ? "&listing=" + pending : "") : "/registries";
  if (registry && result.data) revalidatePath("/registries/" + registry);
  go(destination, result.error || !result.data ? "error" : "saved");
}

export async function changeRegistryItem(form: FormData) {
  const context = await familyContext();
  const registry = registryId(form);
  const slug = slugValue(form, "listing");
  if (!context?.user || !registry || !slug) return go("/registries", "error");
  const route = "/registries?registry=" + registry;
  const { data: ownedRegistry } = await context.client.from("registries")
    .select("id").eq("id", registry).eq("owner_id", context.user.id).maybeSingle();
  if (!ownedRegistry) return go("/registries", "error");
  const items = context.client.from("registry_items");
  const intent = value(form, "intent");
  if (intent === "remove") {
    const { error } = await items.delete().eq("registry_id", registry).eq("listing_slug", slug);
    return go(route, error ? "error" : "saved");
  }
  if (intent === "update-options") {
    const options = registryItemOptions(form.get("quantity"), form.get("priority"));
    if (!options) return go(route, "error");
    const { data, error } = await items.update(options).eq("registry_id", registry).eq("listing_slug", slug)
      .select("listing_slug").maybeSingle();
    if (error || !data) return go(route, "error");
    revalidatePath("/registries/" + registry);
    return go(route, "saved");
  }
  const listing = await listingBySlug(slug);
  if (!listing) return go(route, "error");
  const { error } = await items.upsert({
    registry_id: registry,
    listing_slug: slug,
    listing_title: listing.title,
    kind: listing.kind
  }, { ignoreDuplicates: true });
  go(route, error ? "error" : "saved");
}

export async function publishOffering(form: FormData) {
  const [family, discovery] = await Promise.all([familyContext(), Promise.resolve(discoveryWriter())]);
  const actor = family?.user;
  const mayPublish = actor?.is_anonymous || actor?.app_metadata.competition_demo === true;
  if (!actor || !mayPublish || !discovery) return go("/studio", "unavailable");
  const template = value(form, "template");
  const neighborhood = value(form, "location");
  const price = Number(value(form, "price"));
  if (!offeringTemplates.includes(template) || !neighborhoods.includes(neighborhood) || !Number.isInteger(price) || price < 0 || price > 300) return go("/studio", "error");
  const published = value(form, "intent") !== "draft";
  const { data: slug, error } = await discovery.rpc("publish_demo_offering", {
    bridge_token: process.env.DISCOVERY_BRIDGE_TOKEN!,
    owner: actor.id,
    offer_template: template,
    offer_location: neighborhood,
    offer_price: price,
    make_public: published
  });
  if (error || typeof slug !== "string") return go("/studio", "error");
  revalidatePath("/");
  revalidatePath("/listing/" + slug);
  go(published ? "/studio?listing=" + slug : "/studio", "saved");
}

export async function saveDemoStorefront(form: FormData) {
  const [family, discovery] = await Promise.all([familyContext(), Promise.resolve(discoveryWriter())]);
  const actor = family?.user;
  const mayPublish = actor?.is_anonymous || actor?.app_metadata.competition_demo === true;
  if (!actor || !mayPublish || !discovery) return go("/studio", "unavailable");
  const template = value(form, "storefront");
  const location = value(form, "storefrontLocation");
  if (!["maker", "outdoors", "music"].includes(template) || !neighborhoods.includes(location)) {
    return go("/studio", "error");
  }
  const { data: slug, error } = await discovery.rpc("save_demo_storefront", {
    bridge_token: process.env.DISCOVERY_BRIDGE_TOKEN!,
    owner: actor.id,
    storefront_template: template,
    storefront_location: location,
  });
  if (error || typeof slug !== "string") return go("/studio", "error");
  revalidatePath("/businesses");
  revalidatePath("/businesses/" + slug);
  go("/studio", "saved");
}
