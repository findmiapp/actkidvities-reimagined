import "server-only";

export type RegistryExample = {
  slug: string;
  title: string;
  kind: string;
  description: string;
  listing_slugs: string[];
};

export async function readRegistryExamples(slug?: string): Promise<RegistryExample[]> {
  const url = process.env.NEXT_PUBLIC_FAMILY_SUPABASE_URL;
  const apiKey = process.env.NEXT_PUBLIC_FAMILY_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !apiKey) return [];
  const query = new URLSearchParams({ select: "slug,title,kind,description,listing_slugs", order: "title" });
  if (slug) query.set("slug", "eq." + slug);
  try {
    const response = await fetch(new URL("/rest/v1/registry_examples?" + query.toString(), url), {
      headers: { apikey: apiKey },
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    });
    if (response.ok) return await response.json() as RegistryExample[];
  } catch {
    // The rest of the page stays available if the Family database is temporarily unreachable.
  }
  return [];
}
