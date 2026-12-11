# Actkidvities Reimagined

Discover, plan, and celebrate childhood in one place. Families can find activities, events, experiences, products, and birthday packages across NYC and North Jersey, organize family time, and build wishlists that combine products and experiences. Businesses and organizers can showcase fictional storefronts and publish into the same catalog.

[Open the competition application](https://actkidvities-reimagined.vercel.app) · [Public repository](https://github.com/findmiapp/actkidvities-reimagined)

## Builder Day provenance

Actkidvities is an existing business concept. The release tagged `builder-day-2026` is the independent implementation created for the Supabase × Codex NYC Builder Competition on December 10, 2026. Work after that release lives on `post-competition`. The source, database schema, seed fixtures, original images, and release infrastructure were created for this entry. No existing proprietary implementation or production database was used. Businesses, reviews, demo accounts, and child profiles are fictional.

## Try the demo

1. Search for **Something fun for my seven-year-old under $50 in Brooklyn**. Open a listing from the results or ask the bottom-right assistant for three ideas. The assistant accepts typing and voice input in supported browsers. **Find similar ideas** optionally downloads a browser-local model and uses semantic ranking with the same filters.
2. Select **Save to family** or **Plan an outing**, then **Start demo session**. The session owns its saves and plans. A plan can be downloaded as an iCalendar file.
3. Open **Registries** to combine a product and an experience. Choose link sharing to make a registry readable without signing in. **Browse registry ideas** shows ten sample wishlists backed by the Family database.
4. Open **Provider studio** and start a demo session if prompted. Publish a fictional storefront, save an offering as a draft, then publish the offering. It will appear in the storefront and public discovery.

## Architecture

- **Discovery** stores businesses, locations, categories, reviews, and 51 starting listings. Public reads are governed by row-level security. A scoped, server-authenticated database function accepts synthetic publications from verified Family demo sessions.
- **Family** owns Supabase Auth, profiles, fictional child profiles, collections, plans, and registries. RLS scopes writes and private reads to the authenticated user. When anonymous Auth is unavailable, visitors receive individual, single-use synthetic accounts from a finite pool. No account password goes to the client.
- **Search** uses natural-language parsing, synonym expansion, PostgreSQL full-text rank, and structured filters. An opt-in Apache-2.0 MiniLM model runs in the browser and sends an embedding to Project A. PostgreSQL applies structured constraints before ranking candidates by pgvector similarity and text relevance. New provider listings are searchable immediately by text. The vector seed covers the starting catalog.
- **App and release** use Next.js, TypeScript, GitHub, and Vercel. Development goes to `post-competition`, with a separate Vercel project during judging. The competition domain and `main` remain pinned to the submitted release.

## Post-competition development

[Implementation backlog](BACKLOG.md) · [Competition snapshot](https://github.com/findmiapp/actkidvities-reimagined/tree/builder-day-2026)

Use Node.js 24 and run `npm ci`, `npm test`, `npm run typecheck`, and `npm run build`. With Supabase variables unset, `npm run dev` serves synthetic discovery fixtures and skips hosted account or provider writes. The separate deployed preview also uses fixtures until isolated hosted services are approved or available. The post-competition build and seed script explicitly reject both frozen competition project origins.

### Disposable Supabase stacks

1. With Docker running, use `npm run supabase:local -- start`. This creates two isolated local projects with the pinned Supabase CLI and applies the checked-in migrations. The command uses temporary project directories and does not link to a hosted Supabase project.
2. Copy `.env.example` to `.env.local`. Use the local Discovery API at `http://127.0.0.1:55321` and the Family API at `http://127.0.0.1:56321` with their local publishable keys. For adult account testing, set `APP_AUTH_ORIGIN=http://127.0.0.1:3000` and generate a local-only 32-byte hexadecimal `AUTH_RECOVERY_SECRET`. Local Family Auth captures confirmation and recovery email at `http://127.0.0.1:56324` and permits isolated anonymous sign-ins.
3. To exercise scoped provider publishing against local Discovery, set a new 32-byte hex `DISCOVERY_BRIDGE_TOKEN` in `.env.local` and configure its SHA-256 digest in the local `ak_private.provider_bridge` table. Keep local secrets out of Git.
4. Use `npm run supabase:local -- status` to check the local stacks and `npm run supabase:local -- stop` when finished. Keep the two competition databases unchanged during judging.

Hosted registration and account recovery require a separate permitted Family backend, configured email delivery, and an exact callback allowlist. The fixture-only Vercel preview cannot exercise those flows.

### Follow-on persistence checks

The local-only Auth browser harness is `npm run test:auth:e2e`. See [the checkpoint](BACKLOG.md#continuation-checkpoint) for the isolated Family and Mailpit environment variables. The PostgreSQL policy suite is part of `npm test` and uses disposable databases. New publication embeddings are queued by Discovery migration 009. The offline worker accepts a pinned local model directory and connects only to the disposable Discovery SQL port.
