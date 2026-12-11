# Actkidvities Reimagined implementation backlog

The competition release remains the baseline. Use `post-competition` as the execution branch and `builder-day-2026` as the permanent snapshot. This backlog distinguishes behavior exercised against it from implementation that still needs evidence and features that have not started. Use synthetic records and independently provisioned backends for follow-on release testing.

- Competition baseline: commit `1aa3e1f`, public deployment `dpl_8CjTZC6YooK1mLf6HgZk2BZ7jf4K`, stable domain `actkidvities-reimagined.vercel.app`.
- Verification baseline: browser smoke on the public domain at 390px and 1440px; full signed-in demo checks on the exact local production artifact for the registry change; direct database checks of the two competition projects' migration and RLS state. Preserve the SHA and deployment ID with every new checkpoint.
- **Verified** means the stated scope was exercised. **Partial** means a working subset exists or complete verification remains. **Implemented, unverified** means code exists without a complete end-to-end test. **Queued** means not implemented. **Blocked** needs a dependency or an authorization. **Deferred** is intentionally outside the active milestone. Demo access and synthetic provider privileges are deliberately limited.

## Phase 1 — Architecture, identity, integrity and quality

| Requirement | Status | Evidence and next checkpoint |
| --- | --- | --- |
| Application and database architecture | Verified | Next.js and TypeScript, two independent Supabase projects for Discovery and Family, migration/seed files, scoped Family-to-Discovery publishing. Add isolated configuration validation and document tenant boundaries before extending access. |
| Parent registration and sign-in | Implemented, unverified | Registration, confirmation callback, sign-in and sign-out exist behind explicit Auth configuration. Run browser flows against the local mail catcher before enabling a hosted environment. |
| Anonymous and demo access | Verified for demo | Public Discovery works signed out. Native anonymous Auth is used when configured; otherwise the server claims a one-time synthetic seat. Verify exhaustion, session expiry and device restart handling in the isolated environment. |
| Recovery and account lifecycle | Implemented, unverified | Recovery callback, session-bound reset proof and post-reset sign-out exist. Verify stale or forged proof rejection and delivery with the disposable Family stack. |
| RLS and integrity | Partial | Baseline audit verified RLS and no direct anonymous writes on the initial ten public tables; authenticated owner scoping and server-verified publication were exercised. Add a two-tenant policy matrix covering private reads, impersonation, invites, provider roles, registry visibility, and every new table. Keep migrations additive and test repeatable seeds. |
| Automated testing | Partial | `scripts/smoke.mjs` covers build output via running app, public paths, mobile constraints, credential signatures, and opt-in synthetic full flows. Add repeatable unit, integration, RLS and CI checks with isolated credentials. |
| Loading and error states | Partial | Search empty states, assistant in-flight/error feedback and status messages exist. Add consistent route loading, retry and recoverable application errors, including backend unavailability. |
| Accessibility and responsive behavior | Partial | Keyboard-capable native controls, labelled assistant, touch search and no horizontal overflow at 390px/1440px were verified. Add keyboard-only, focus, screen-reader, contrast, reduced-motion, zoom and mobile keyboard checks across routes. |

## Phase 2 — Discovery and assistance

| Requirement | Status | Evidence and next checkpoint |
| --- | --- | --- |
| Semantic search | Partial | Optional browser-local embedding model and PostgreSQL pgvector retrieval use hard constraints with lexical ranking. Public smoke verified lexical and structured retrieval. Exercise model download, vector result relevance, fallback and bad-network behavior in the isolated release. |
| Intent extraction | Verified for core examples | Natural-language age, budget, neighborhood, weekend/date, accessibility, capacity and multiple age checks returned live results. Add ambiguous time, date and multi-location parsing tests. |
| Ingestion embeddings | Partial | The additive Discovery migration queues new publications and edits. Disposable PostgreSQL tests cover claim, retry, stale-result rejection and public grants. A loopback-only offline MiniLM worker is included. Scheduled execution and isolated end-to-end deployment remain pending. |
| Ranking and relevance | Partial | Full-text, synonym, structured constraint and vector ranking exist for supported searches. Add controlled relevance fixtures and compare result quality and latency by query type. |
| Map, filters, categories and neighborhoods | Verified for demo | OpenStreetMap and six area selections, category/date/setting/age/price/accessibility controls, and local business links render. Verify bounding boxes, keyboard controls and degraded map behavior. |
| Listing details and storefronts | Verified for demo | Public listing and storefront routes load with related offerings; restricted provider publication appears on both. Expand detail and location management as Phase 5 evolves. |
| Recommendations | Partial | Related listings and private family preference recommendations exist. Validate diverse results by age, interests, availability and household context. |
| Typed assistant | Verified | Bottom-right assistant opened, accepted a typed prompt and returned three matching options; a separate query returned newly published Supabase-only slugs absent from fixtures. Improve follow-up context and validate requests with under three exact matches. |
| Microphone | Partial | Browser speech recognition control exists where supported; live microphone capture was not verified. Test permission allow/deny, unavailable recognition and transcript editing. |

## Phase 3 — Family planning and permissions

| Requirement | Status | Evidence and next checkpoint |
| --- | --- | --- |
| Parent and child profiles | Partial | A demo profile saves a neighborhood and creates fictional name/age entries. Add parent profile fields, durable age/interest preferences and consent-aware profile lifecycle. |
| Family roles and permissions | Queued | Current ownership is a single authenticated user. Add households, parent/member roles, policy-backed role changes and negative cross-household tests. |
| Shared calendar and plans | Partial | Private dated plans and authenticated iCalendar download were exercised; logged-out download returned 401. Add invited shared calendars, calendar views, scheduling edits, timezones and agreement on export permissions. |
| Saves and custom collections | Partial | Created named private collections and a save-to-collection flow. Disposable PostgreSQL verified uniqueness, ownership, persistence and rejection of cross-owner collection IDs. Hosted and browser writes, rename, archive, multiple membership and sharing remain pending. |
| Preferences, recommendations and upcoming items | Partial | Neighborhood preference, age-driven recommendations, upcoming plans and upcoming demos exist. Expand interests, time/budget/accessibility preferences and verify filtering for all children. |
| Invitations | Queued | Add single-use expiring household invitations, explicit acceptance and role assignment. Verify revoked and reused token rejection. |
| Notifications | Queued | Add test-visible in-app notices for invitations and plans, opt-in settings and delivery deduplication. Defer external delivery until credentials and authorization exist. |

## Phase 4 — Universal registries

| Requirement | Status | Evidence and next checkpoint |
| --- | --- | --- |
| Occasions and custom registries | Partial | Birthday, holiday, baby, general, educational and experience types exist. Add configurable occasions and reusable templates without restricting ages. |
| Products, activities, classes, events, experiences, birthdays and other items | Partial | Catalog items can mix products, activities, events, experiences and birthday packages. Classes can be represented by activities. Add a first-class class type if needed and a safe external/other item model. |
| Customization | Partial | Title, type, visibility and description are implemented. Disposable PostgreSQL verified description on explicitly public shares and private registry denial. Cover, event date, notes, ordering and presentation controls remain queued. |
| Item management | Partial | Owners add/remove catalog items, and the selected listing survives registry creation. Quantity and priority are implemented and verified with real database constraints and owner-only update policies. Browser editing of these fields and bulk operations remain pending. |
| Sharing and visibility | Verified for demo | Private ownership, UUID link sharing and logged-out reader; copy control includes selectable fallback. Add explicit access controls, revoke/renew tests and unlisted privacy checks. |
| Reservations | Queued | Design quantity-aware, private claim reservations with concurrency and expiry tests. |
| Fulfillment | Queued | Model reserved, fulfilled and cancelled states without real payments; scope fulfillment and guest identity access. |
| Import | Queued | Add approved catalog import and validation. Keep external retailer ingestion and credential-dependent integrations behind separate authorization. |

## Phase 5 — Provider and brand manager

| Requirement | Status | Evidence and next checkpoint |
| --- | --- | --- |
| Onboarding and business profiles | Partial | Restricted demo session chooses a fictional business template and location. Add verified provider registration, business application states and a profile editor. |
| Storefront and customization | Partial | Publishes a public storefront connected to a provider's offering. Add editable fields, imagery, safe contact details and style options. |
| Business locations and teams | Partial | Discovery stores synthetic locations, and a demo provider can change a single area. Add multi-location CRUD and location/publisher team permission scopes. |
| Offering edits, drafts and public status | Verified for bounded demo | One provider-owned offering can be created, edited, drafted and published, with drafts excluded from anonymous storefronts. Expand to multiple independent offerings and guarded edit history. |
| Recurrence and availability | Partial | Catalog supports availability and event starts. Add recurrence rules, timezones, cancellations, inventory/capacity and availability windows. |
| Multiple catalogs and offering types | Partial | Five synthetic offering templates cover activity, event, experience, product and birthday. Add provider-owned catalogs, edit/move/archive workflows and type-specific fields without cross-provider write access. |
| Birthdays and inquiries | Partial | Birthday packages are discoverable; no inquiry workflow established. Add group size, package options and permission-scoped inquiry states. |
| Registry inclusion | Verified for baseline | Published Discover offerings can be selected in a registry. Test availability changes and archive behavior for previously saved items. |
| Analytics | Queued | Add privacy-conscious events and provider-only aggregated reporting. |
| Realtime | Verified for publication | A second open browser received the Supabase update and refreshed to show the new listing without a manual reload. Add operational checks for retries, reconnect and unpublishing. |
| Memberships | Partial | Free, Membership and Managed Pro amounts are illustrative. Add sandboxed membership state, role entitlements and billing boundary tests without charging. |
| Multi-type ownership | Partial | Server verifies Family identity and scopes the demo service to a provider-owned slot. Replace demo-only privileges with verified business/team permissions for each record type. |

## Phase 6 — Test-mode commerce

| Requirement | Status | Evidence and next checkpoint |
| --- | --- | --- |
| Products, activities, events, experiences and birthdays | Queued for checkout | Display prices and catalog entries exist. Design line items and type-specific booking or quantity validation. |
| Cart and orders | Queued | Add anonymous/cart handoff, owner scoping, idempotent checkout and test-only order transitions. |
| Commissions | Queued | Model commission rules with explicit rounding, versioning and provider reporting in sandbox. |
| Refunds | Queued | Implement test-only full and partial refund state plus retries and audit evidence. |
| Reporting | Queued | Add reconciled test orders, refunds and commissions with authorized export. Keep production API credentials, charging, fulfillment and connected payment accounts out of preview. |

## Phase 7 — Administration

| Requirement | Status | Evidence and next checkpoint |
| --- | --- | --- |
| Users, businesses and applications | Queued | Establish least-privilege administrator roles, user/business queues, application review, and limited actions. |
| Moderation, categories and content | Partial data foundation | Categories and synthetic catalog rows exist; no admin management interface established. Add review and approval states and audit every mutation. |
| Registries and memberships administration | Queued | Provide privacy-scoped support actions, clearly separated from private family content and test billing operations. |
| Analytics, audit and security | Queued | Add event contracts, append-only security and administrative audit records, retention, role denial cases and scoped exports. |
| Support and feature flags | Queued | Add support triage and auditable flags scoped by environment. Test and review before exposing any administrative interface. |

## Phase 8 — Product presentation and synthetic data

| Requirement | Status | Evidence and next checkpoint |
| --- | --- | --- |
| Visual identity, typography and hierarchy | Verified for baseline | Original editorial identity and locally hosted typography. Maintain a shared set of spacing and type tokens when expanding workspaces. |
| Photography and listing imagery | Verified for homepage | Original hero and supporting lifestyle images decoded on phone and desktop; listing and registry photography decoded. Expand device/asset matrix and preserve locally delivered image fallbacks. |
| Density, navigation and responsive experience | Partial | Discover, Plan and Celebrate, product previews and assistant are visible and linked. Desktop and mobile homepage had no overflow. Extend the same interaction quality across deep pages and slow networks. |
| Cohesion across the product | Partial | Discovery, planning, registries and Studio are connected and smoke-tested. Improve shared navigation and state handoffs as production ownership evolves. |
| Synthetic data | Partial | Repeatable seeds cover the starting catalog, businesses, locations, reviews, Family registry examples and restricted demo seats. Ensure follow-on fixture counts cover new households, teams, schedules, inventory, orders, moderation and support cases. Use no real child information. |

## Execution order and durable checkpoints

1. **Environment gate.** Record the competition branch, commit, deployment and domain. Create a separate code branch/worktree and use fixture-only local development until independent Supabase projects are available. Inspect configuration without decrypting values. Build a preview-only guard that rejects the competition project refs for both Supabase clients before a read or write-enabled preview is built or served.
2. **Architecture and identity gate.** Reproduce migrations and synthetic seeds on the isolated pair. Establish account recovery, tenancy/ownership, role matrix, and automated negative RLS tests before granting family, provider or administrator roles.
3. **Discovery gate.** Expand ingestion/ranking and fixture coverage. Verify typed search, hard filters, voice fallback, listings, storefronts and mapped neighborhoods on standard and poor-network configurations.
4. **Family and registry gate.** Ship shared permissions, planning and registries incrementally. Verify logged-out public links, invite expiry, recoverable failures, and no unauthorized cross-family access.
5. **Provider gate.** Verify multi-provider ownership, publication lifecycle, recurrence/availability, inquiry states, and Realtime from authenticated action to a logged-out discovery view.
6. **Commerce and admin gate.** Implement test-only payment/order states and least-privilege administration. Verify idempotency, refusal of production payment credentials, and audit trails before enabling writes.
7. **Visual and release gate.** Run focused checks during every phase. Before sharing a candidate, verify build, browser smoke, security matrix, responsive appearance, actual deployed revision and data sources. Keep the competition alias and databases unchanged. Track implemented scope, observed failures, and deferred work at each checkpoint.

### Preview isolation findings

- The existing Vercel project has no custom environment. Its general Preview settings currently include both Supabase URL/key pairs, the Discovery bridge token and the Family demo pool token. A standard Preview can inherit competition access even on a different branch.
- A same-project route would require a distinct Git branch, independently authorized Supabase backends, all six branch-scoped Preview overrides, and a build/runtime guard for the two approved preview project refs. Verify that the provider associates the deployment with that exact branch before enabling the candidate. Branch settings and protection are separate from data-plane isolation.
- Use a generated Preview URL with no production target, alias assignment or promotion. The existing production deployment also appears under the current `develop` branch alias, so do not reuse that alias for a preserved release.
- A fixture-only Cloud-local preview with competition variables absent can be validated now without Vercel or Supabase changes. In this mode, disable privileged or persistence-dependent actions and label fixture data explicitly. Verify feature writes only when isolated backing services are available.

Verification references: `README.md`, `scripts/smoke.mjs`, `app/family-actions.ts`, `lib/discovery.ts`, `app/discovery-assistant.tsx`, and `supabase/`. Vercel references: [Preview environment variables](https://vercel.com/docs/environment-variables), [Deployment promotion](https://vercel.com/docs/deployments/promoting-a-deployment).

### Post-competition milestone

- The annotated tag identifies competition SHA `1aa3e1f`. The submitted alias still resolves to `dpl_8CjTZC6YooK1mLf6HgZk2BZ7jf4K`.
- The separate Vercel project `actkidvities-post-competition` uses fixtures and has no hosted database or write credentials. Do not add either frozen Supabase origin to it.
- The build and seed script reject both frozen origins. Targeted tests cover isolation, several natural-language constraints, and Auth input validation. Assistant focus and cancellation were exercised in Chromium with a mocked API.
- Run the isolated Postgres/Auth checks next. Validate email confirmation, recovery, anonymous sign-in, cross-owner RLS, registry privacy, and scoped provider writes. Record actual results before enabling Auth on a hosted preview.
- Then add an additive household/collection model and negative authorization tests, followed by publication embedding ingestion in isolated development. Paid hosted isolation, external payments, and production promotion remain deferred pending authorization.

### Continuation checkpoint

- Branch to resume: `post-competition`. Do not promote it to the submitted Vercel project during judging. The hosted development project is `prj_D0IDqVezP1XkK7ssUvm1bfvqSrIl`, with no competition credentials configured.
- Use `npm ci && npm test && npm run typecheck && npm run build && npm run test:preview`. Branch-only GitHub Actions runs these checks with read-only repository permissions. Production dependencies passed the npm vulnerability audit at this milestone.
- Local hosted-equivalent Auth is **blocked** on Docker disk capacity in this worker. Both the full Supabase image pull and a smaller PostgreSQL attempt failed to register layers. No hosted migration was applied. The disposable PGlite tests exercise SQL and RLS with simulated JWT claims. They do not prove email delivery, browser session exchange, or password recovery.
- On a worker with sufficient Docker space, run `npm run supabase:local -- start` and configure only the printed local publishable keys. For `npm run test:auth:e2e`, set `ACCOUNT_E2E_FAMILY_ORIGIN=http://127.0.0.1:56321`, `ACCOUNT_E2E_MAIL_ORIGIN=http://127.0.0.1:56324`, and `ACCOUNT_E2E_PUBLISHABLE_KEY` to the local key. The harness starts its own loopback application and uses the local Auth callback allowlist. Verify email confirmation, invalid and valid recovery, password replacement, and anonymous-to-adult isolation.
- After the isolated stack passes, exercise browser writes for collections and registry quantities, then publish a synthetic offering and run `AK_EMBEDDING_MODEL_DIR=<offline-model-root> node scripts/process-listing-embeddings.mjs --run-local`. The worker pins its model artifacts and only connects to the local Discovery SQL port. Check retrieval of the new embedding before designing a hosted schedule.
- Next implementation milestone after those gates: household memberships and invitations, with cross-household policy tests. Then add provider memberships and multi-offering management. Keep reservation, commerce, administration, and notification work in the phase order above.

### Verified preview snapshot

- Application source commit `394c33ec60ad7de50c81da48a7a0671fd092d981`.
- Protected preview deployment `dpl_D8vbfaT6XsuchDXxbSV66aCZTBYK` is READY. [Open the post-competition preview](https://actkidvities-post-competition-jvu15xxzi.vercel.app)
- Verified fixture homepage and photography, constrained search, three assistant suggestions, sample registries and unavailable Auth. Local TypeScript, optimized build, loopback smoke and 24 focused tests passed. The fixture preview intentionally has no hosted Auth or write credentials.
- Isolated PGlite tests verified RLS and queue transitions; the local MiniLM worker wrote one vector in a disposable test database and a second pass found no queued work. No hosted migration or inference was run.
