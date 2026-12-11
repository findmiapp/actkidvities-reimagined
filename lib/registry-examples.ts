import "server-only";
import fixture from "./demo-registry-examples.json";

export type RegistryExample = {
  slug: string;
  title: string;
  kind: string;
  description: string;
  listing_slugs: string[];
};

type RegistryExampleCatalog =
  | { source: "family" | "fixture"; examples: RegistryExample[] }
  | { source: "unavailable"; examples: [] };

function isRegistryExample(value: unknown): value is RegistryExample {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.slug === "string"
    && typeof row.title === "string"
    && typeof row.kind === "string"
    && typeof row.description === "string"
    && Array.isArray(row.listing_slugs)
    && row.listing_slugs.every((slug) => typeof slug === "string");
}

export async function readRegistryExampleCatalog(slug?: string): Promise<RegistryExampleCatalog> {
  const url = process.env.NEXT_PUBLIC_FAMILY_SUPABASE_URL;
  const apiKey = process.env.NEXT_PUBLIC_FAMILY_SUPABASE_PUBLISHABLE_KEY;
  if (!url && !apiKey) {
    return { source: "fixture", examples: slug ? fixture.filter((example) => example.slug === slug) : fixture };
  }
  if (!url || !apiKey) return { source: "unavailable", examples: [] };
  const query = new URLSearchParams({ select: "slug,title,kind,description,listing_slugs", order: "title" });
  if (slug) query.set("slug", "eq." + slug);
  try {
    const response = await fetch(new URL("/rest/v1/registry_examples?" + query.toString(), url), {
      headers: { apikey: apiKey },
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    });
    if (response.ok) {
      const examples: unknown = await response.json();
      if (Array.isArray(examples) && examples.every(isRegistryExample)) return { source: "family", examples };
    }
  } catch {
    // The rest of the page stays available if the Family database is temporarily unreachable.
  }
  return { source: "unavailable", examples: [] };
}

export async function readRegistryExamples(slug?: string): Promise<RegistryExample[]> {
  return (await readRegistryExampleCatalog(slug)).examples;
}
