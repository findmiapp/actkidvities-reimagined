import { interpretSearch, type SearchFilters } from "@/lib/discovery";
import SemanticClient from "./semantic-client";

export default function SemanticIdeas({ query, filters }: { query: string; filters: SearchFilters }) {
  if (!query.trim() || !process.env.NEXT_PUBLIC_DISCOVERY_SUPABASE_URL || !process.env.NEXT_PUBLIC_DISCOVERY_SUPABASE_PUBLISHABLE_KEY) {
    return null;
  }
  const { constraints, terms } = interpretSearch(query, filters);
  return <SemanticClient key={JSON.stringify({ query, filters })} query={query.slice(0, 250)} terms={terms} constraints={{ ...constraints }} />;
}
