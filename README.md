# Actkidvities Reimagined

Discover, plan, and celebrate childhood in one place. Families can find activities, events, experiences, products, and birthday packages across NYC and North Jersey, organize family time, and build wishlists that combine products and experiences. Businesses and organizers can showcase fictional storefronts and publish into the same catalog.

[Open the competition application](https://actkidvities-reimagined.vercel.app) · [Public repository](https://github.com/findmiapp/actkidvities-reimagined)

## Builder Day provenance

Actkidvities is an existing business concept. This repository contains an independent implementation created for the Supabase × Codex NYC Builder Competition on December 10, 2026. The source, database schema, seed fixtures, original images, and release infrastructure were created for this entry. No existing proprietary implementation or production database was used. Businesses, reviews, demo accounts, and child profiles are fictional.

## Try the demo

1. Search for **Something fun for my seven-year-old under $50 in Brooklyn**. Open a listing from the results or ask the bottom-right assistant for three ideas. The assistant accepts typing and voice input in supported browsers. **Find similar ideas** optionally downloads a browser-local model and uses semantic ranking with the same filters.
2. Select **Save to family** or **Plan an outing**, then **Start demo session**. The session owns its saves and plans. A plan can be downloaded as an iCalendar file.
3. Open **Registries** to combine a product and an experience. Choose link sharing to make a registry readable without signing in. **Browse registry ideas** shows ten sample wishlists backed by the Family database.
4. Open **Provider studio** and start a demo session if prompted. Publish a fictional storefront, save an offering as a draft, then publish the offering. It will appear in the storefront and public discovery.

## Architecture

- **Discovery** stores businesses, locations, categories, reviews, and 51 starting listings. Public reads are governed by row-level security. A scoped, server-authenticated database function accepts synthetic publications from verified Family demo sessions.
- **Family** owns Supabase Auth, profiles, fictional child profiles, collections, plans, and registries. RLS scopes writes and private reads to the authenticated user. When anonymous Auth is unavailable, visitors receive individual, single-use synthetic accounts from a finite pool. No account password goes to the client.
- **Search** uses natural-language parsing, synonym expansion, PostgreSQL full-text rank, and structured filters. An opt-in Apache-2.0 MiniLM model runs in the browser and sends an embedding to Project A. PostgreSQL applies structured constraints before ranking candidates by pgvector similarity and text relevance. New provider listings are searchable immediately by text. The vector seed covers the starting catalog.
- **App and release** use Next.js, TypeScript, GitHub, and Vercel. Development goes to `develop`. Verified releases are promoted to the stable Vercel domain and reflected on `main`.

## Run locally

1. Use Node.js 20.9 or newer and run `npm ci`.
2. Copy `.env.example` to `.env.local` and configure the public names and keys for two fresh Supabase projects.
3. Apply `supabase/discovery/001_schema.sql`, `003_demo_publish_bridge.sql`, `004_semantic_search.sql`, `007_provider_listing_status.sql`, and `008_demo_storefront.sql` to Discovery. Apply the SQL in `supabase/family/migrations` in timestamp order to Family.
4. With `psql` installed, set `DISCOVERY_DATABASE_URL` and `FAMILY_DATABASE_URL` for the matching projects and run `npm run seed:demo`. The seed is repeatable and preserves claimed seats. Set the server-only `FAMILY_DEMO_POOL_TOKEN` to a randomly generated 32-byte hex value before the first seed if anonymous Auth is unavailable. Keep the same token on future runs.
5. To enable the provider demo, generate a separate 32-byte hex `DISCOVERY_BRIDGE_TOKEN`. Save the token as a server-only environment variable and its SHA-256 digest as `ak_private.provider_bridge.secret_digest` in Discovery. Keep all secrets out of Git and browser code.
6. Run `npm run dev`. Verify with `npm run build` and `node scripts/smoke.mjs <url>`. Use `--exercise-demo` only when you intentionally want to create synthetic QA records.

The demo uses original generated art, self-hosted SIL Open Font License typefaces, and an attributed OpenStreetMap embed. The first semantic search downloads the public model and needs a compatible browser. Regular search remains available if the model cannot load. Pricing is illustrative. Payments, fulfillment, and production business administration are outside this implementation.
