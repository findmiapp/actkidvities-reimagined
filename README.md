# Actkidvities Reimagined

Actkidvities Reimagined helps families discover activities, events, experiences, gifts, and birthday outings around New York City and northern New Jersey. Discovery, family planning, registries, and provider tools share one catalog.

## Competition provenance

Actkidvities is an existing business concept. This is an independent competition implementation for the Supabase × Codex NYC Builder Competition on December 10, 2026. The source, schema, seed fixtures, and release infrastructure in this repository were created for the competition. No existing proprietary application code or production databases were used. All businesses, reviews, and family examples are fictional.

## Run locally

1. Use Node.js 20.9 or newer and run `npm ci`.
2. Copy `.env.example` to `.env.local` and use credentials for your own new projects.
3. Apply the schema and demo seed SQL in `supabase/discovery` to Discovery and the SQL in `supabase/family` to Family. Keep passwords and server credentials out of version control.
4. Run `npm run dev`. Use `npm run build` before release.

## Two Supabase projects

- **Discovery** stores the public catalog, business storefronts, locations, categories, and fictional reviews. PostgreSQL ranks text matches and applies structured constraints. Realtime can refresh the public catalog as scoped provider records are published.
- **Family** is the Auth authority and stores private saved listings, plans, and registries under row-level security. Only registries explicitly shared by their owners are readable by other visitors.

The web app uses Next.js and TypeScript. The search accepts conversational queries and uses intent parsing, synonyms, full-text ranking, and structured filtering. It uses no embedding model or paid AI API. There are no real payments, integrations with existing payment accounts, or real children's records.

## Releases

Keep active work on `develop`. Verify a release before updating the stable public deployment and `main`. Preserve the public hostname on subsequent releases.
