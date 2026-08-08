# Dukkanify AI Store Builder — Implementation Plan

> **Status: complete.** This plan was written from an audit of the repository
> against the assessment brief, and every phase in it has shipped. It is kept as
> a record of what was found and why the work was sequenced this way — the
> current state of the system is described in [`../README.md`](../README.md),
> [`architecture.md`](architecture.md) and [`decisions.md`](decisions.md).

Phased plan to take the current repo to full compliance with the assessment spec and maximise the
100-point rubric. Each phase is independently shippable and ends with its own commits.

**Legend:** ✅ already done · ⚠️ partially done · ❌ missing

---

## Current-state audit

| #   | Spec requirement                                                         | State | Notes                                                                                                                                        |
| --- | ------------------------------------------------------------------------ | ----- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Landing page (hero, CTA, Emirati identity, responsive)                   | ✅    | `app/(marketing)/page.tsx`; verify mobile breakpoints                                                                                        |
| 2   | Google auth + backend session                                            | ✅    | OAuth → self-signed JWT in httpOnly cookie                                                                                                   |
| 3   | Dashboard ("Welcome Abdullah" + Create Store)                            | ⚠️    | Store cards are dead — no link to open/edit/view a store                                                                                     |
| 4   | AI prompt interface                                                      | ✅    | `BuilderClient` with en/ar toggle                                                                                                            |
| 5   | Generation pipeline (theme, hero, categories, 8 products, About/Contact) | ⚠️    | Data is generated correctly, but **typography is never applied** and **About/Contact are unreachable** (nav renders `<span>`, no page route) |
| 6   | Instant live preview                                                     | ✅    | In-memory `StoreDefinition` → `StoreRenderer`                                                                                                |
| 7   | Dynamic editor (titles, colors, descriptions)                            | ⚠️    | Only store name, 3 hero fields, primary colour. No product, section-title, or full-palette editing                                           |
| 8   | PostgreSQL persistence                                                   | ⚠️    | Works, but **no migrations committed** and no publish path                                                                                   |
| 9   | REST + Prisma schema + clean architecture                                | ✅    | Controller → service → repository; DTOs from the shared Zod contract                                                                         |

| Blocking defects                                            | Impact                                                                                                                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| ❌ `Store.status` is never set to `"published"`             | `GET /store/public/:slug` and `/store/[slug]` **404 for every store** — the public storefront is undemoable                                |
| ❌ No ESLint config or dependency in either app             | `pnpm lint` fails outright — direct hit on _Clean Code (15)_ and a DQ smell                                                                |
| ❌ `prisma/migrations/` not committed                       | Reviewer can't `prisma migrate deploy`; schema drift is unprovable                                                                         |
| ❌ RTL never applied                                        | `StoreRenderer` sets `data-store-direction` but no `dir`/`lang` attribute — Arabic stores render LTR while the landing page advertises RTL |
| ⚠️ `.env.example` advertises OpenAI + Gemini                | Neither provider exists → doc/code mismatch under _AI Integration (15)_                                                                    |
| ⚠️ README says `POST /ai/generate` in two places            | Controller is mounted at root (`POST /generate`) — _Documentation (5)_                                                                     |
| ⚠️ `@dukkanify/api` declares `test` but has zero test files | Root `pnpm test` fails                                                                                                                     |

| Bonus                  | State                                                |
| ---------------------- | ---------------------------------------------------- |
| Streaming responses    | ✅ SSE milestones                                    |
| Undo/Redo              | ✅ `useHistory`                                      |
| Version History        | ⚠️ Snapshots written, never read — no restore, no UI |
| Next.js Server Actions | ❌                                                   |
| Realtime updates       | ❌                                                   |

---

## Phase 0 — Unblock the demo (½ day, highest ROI)

Nothing here is new architecture; it's repairing paths that are already 90% built but currently
break a live walkthrough.

**0.1 Publish flow**

- Add `status` to `SaveStoreSchema` (`"draft" | "published"`, default `"draft"`) and persist it in
  `StoresRepository.storeData`.
- Add `PATCH /store/:id/publish` → `StoresService.publish(id, ownerId)` (owner-scoped, flips status,
  returns the store). Keep the ownership check in the service, not the controller.
- Builder: "Publish" button next to Save; on success show the live `/store/{slug}` link.

**0.2 Commit the initial migration**

- `pnpm prisma:migrate --name init` → commit `prisma/migrations/`.
- Add `pnpm prisma:deploy` (`prisma migrate deploy`) for reviewers.

**0.3 Lint toolchain**

- Root `eslint.config.mjs` (flat config) + `typescript-eslint`, shared by both apps.
- `apps/web`: add `eslint`, `eslint-config-next`; `apps/api`: add `eslint`, `@typescript-eslint/*`.
- Add Prettier + `.editorconfig`; `pnpm format:check` in the root scripts.
- Fix every error the first run surfaces. `pnpm lint` must exit 0.

**0.4 Make `pnpm test` green**

- Either add the first API test (Phase 2.1) or set `vitest run --passWithNoTests` in
  `apps/api/package.json` until then. Prefer the former.

**Acceptance:** `pnpm install && pnpm lint && pnpm test && pnpm build` all pass from a clean clone;
generate → save → publish → visit `/store/{slug}` works end to end with `AI_PROVIDER=mock`.

**Commits:** `feat(api): add publish flow`, `chore(db): commit initial migration`,
`chore: add eslint + prettier across the workspace`.

---

## Phase 1 — Close the functional spec (1 day)

**1.1 Multi-page storefront** _(spec req. 5 — About/Contact must be reachable)_

- Route `app/store/[slug]/[[...page]]/page.tsx`; resolve the page slug from params, default `home`.
- `StoreRenderer` nav: render `<Link>` per page instead of `<span>`; accept an optional
  `linkBase` prop so the builder preview can switch pages in-memory without navigation.
- Builder: page tabs (Home / About / Contact) driving `pageSlug` on the preview.

**1.2 Apply the generated theme completely** _(spec req. 5 — "typography rules")_

- The five font enums (`Cairo`, `Tajawal`, `Playfair Display`, `Inter`, `Poppins`) are generated but
  never used. Load them via `next/font/google` in a `StoreFonts` module exposing a
  `Record<FontName, string>` of CSS variables.
- `StoreRenderer` sets `--store-heading`/`--store-body` on its root and applies them to headings/body.
- Map `theme.radius` to a `--store-radius` variable used by cards, buttons, images.

**1.3 RTL, properly** _(explicitly named in the live-coding protocol)_

- `StoreRenderer` root: `dir={store.direction}` and `lang={store.locale}`.
- Replace directional utilities with logical ones (`ms-`/`me-`/`ps-`/`pe-`, `text-start`/`text-end`)
  throughout `components/storefront/*`.
- Builder preview wraps in the same `dir`, so switching to `ar-AE` visibly flips the layout.
- Storefront route sets `<html dir>` via `generateMetadata`/layout for the public page.

**1.4 Editor scope** _(spec req. 7 — "titles, colors, and textual descriptions")_

- Restructure `InlineEditor` into small field-group components driven by the section discriminated
  union, so every section type is editable by construction rather than hand-written per type:
  - all five palette colours + both font pickers + radius,
  - every section's `title`, hero copy, `richText.body`, contact fields, testimonial items,
  - product name / description / price (major units in the input, `toMinor` on write) / category.
- Keep every edit a pure immutable `StoreDefinition` update routed through `useHistory` — that
  invariant is what makes undo/redo and versioning free.
- Optional polish: click-to-edit on the preview using the existing `data-edit` attributes.

**1.5 Dashboard → builder round-trip**

- `GET /store/:id` already returns the relational store; add `?storeId=` handling to the builder:
  fetch, map via `toStoreDefinition`, `reset()` the history, and save back to the same id.
- Make dashboard cards link to `/builder?storeId={id}` with a secondary "View live" link for
  published stores.

**1.6 Categories ↔ products**

- `CategoriesSection` currently renders inert chips. Wire category chips to filter the products
  grid client-side (`useState` in a small client wrapper) so the generated taxonomy is meaningful.

**Acceptance:** an Arabic store generated from a prompt renders RTL with Arabic fonts, all three
pages navigable, every visible string and colour editable with undo/redo, reopenable from the
dashboard.

**Commits:** one per sub-phase, `feat(web): …`.

---

## Phase 2 — Rubric hardening (1 day)

**2.1 Tests** _(Clean Code 15 · AI Integration 15)_

- `apps/api`: unit tests with `@nestjs/testing` —
  - `AiGenerationService`: valid-first-pass; invalid-then-repaired; invalid-twice-throws (assert
    nothing is persisted); JSON extraction from fenced/prose-wrapped output.
  - `StoresService`: `getOwned` throws 404 for a foreign owner; `save` rejects an unowned `storeId`.
  - `PromptService`: system prompt embeds the derived JSON schema and the cultural vocabulary.
- `packages/core`: extend `schema.test.ts` — RTL/locale mismatch, duplicate page types, missing
  hero, 7 and 9 products, non-integer price, unknown section type.
- Optional: one Playwright smoke test (landing → mock generate → edit → save → publish → storefront).

**2.2 Security & validation** _(5 pts)_

- Throttle `/generate` and `/generate/stream` (`@nestjs/throttler`) — the expensive endpoints.
- `helmet` on the API; fail fast at boot if `JWT_SECRET` is unset in production instead of falling
  back to `"change-me-in-production"` (`jwt.strategy.ts:30`, `auth.service.ts`).
- Validate config at startup with a Zod env schema in `ConfigModule.forRoot({ validate })`.
- Document the cookie/CORS story: `SameSite=lax` works because web and API are same-site in dev;
  note the production requirement (same registrable domain or `SameSite=None; Secure`).
- Cap AI cost: `max_tokens` is already bounded; add a request timeout + one bounded retry on
  transport errors in `AnthropicProvider`.

**2.3 Performance** _(5 pts)_

- Public storefront: swap `cache: "no-store"` for a tagged fetch + `revalidateTag` on publish
  (ISR), so published stores are static and instantly invalidated.
- `generateStaticParams` for published slugs.
- Confirm the builder is the only client component of consequence; keep landing/dashboard/storefront
  server-rendered.
- Add composite indexes if any new query patterns appear; the existing `@@index([storeId, category])`
  covers category filtering.

**2.4 Architecture polish** _(20 pts — the largest single bucket)_

- Extract a `StoreMapper` (definition ↔ relational rows) so `StoresRepository` holds queries only.
- Add a `PublishService` or keep publish in `StoresService` — but document the boundary.
- Introduce a domain-error layer (`StoreNotFoundError`) mapped to HTTP by a Nest exception filter,
  so services stay transport-agnostic.
- Add a global `LoggingInterceptor` recording generation latency, provider, and token usage.

**Commits:** `test(api): …`, `feat(api): rate limiting + config validation`,
`perf(web): cache published storefronts with tag revalidation`, `refactor(api): extract store mapper`.

---

## Phase 3 — Bonus capabilities (½–1 day)

Ordered by rubric value per hour.

**3.1 Version history + restore** — the snapshot table already exists and is populated; this is the
cheapest bonus in the repo.

- `GET /store/:id/versions` (owner-scoped, list metadata only) and
  `POST /store/:id/restore/:version` → validates the snapshot against `StoreDefinitionSchema` and
  writes a **new** version (never destructive).
- Builder: a history panel listing `version · label · createdAt` with Restore.

**3.2 Next.js Server Actions** — explicitly named in the bonus list and currently unused.

- Convert save/publish/restore from `lib/api.ts` fetches to server actions in
  `app/builder/actions.ts`, forwarding the session cookie via `cookies()`, then `revalidateTag`.
- Keep streaming generation on the SSE fetch path — server actions can't stream milestones.

**3.3 Realtime**

- Cheapest credible version: an SSE `GET /store/:id/events` channel emitting `store_updated` on
  save/publish, so a second open tab (or the public page in a preview iframe) updates live.
- Say plainly in the README that this is a single-process EventEmitter and would move to Redis
  pub/sub at scale — the honest answer scores better than a fake one.

**3.4 Multi-provider** — closes the `.env.example` mismatch and directly serves _AI Integration_.

- Add `OpenAiProvider` and `GeminiProvider` behind the existing `AiProvider` interface.
- Turn the `ai.module.ts` factory into a registry keyed by `AI_PROVIDER`, with an optional fallback
  chain (primary → secondary → mock) — a concrete demonstration of why the abstraction exists.

---

## Phase 4 — Documentation & submission hygiene (½ day)

- Fix the `/ai/generate` → `/generate` mismatch in README and `docs/architecture.md`.
- Update the README feature matrix so nothing is claimed before it ships (version history, realtime,
  RTL) — over-claiming is worse than a shorter list.
- Add: architecture diagram refresh, the publish flow, migration commands, `AI_PROVIDER` matrix,
  test instructions including single-test invocation.
- `docs/ai-workflow.md`: extend with the prompts used in Phases 0–3, what was accepted, what was
  rejected and why. This is a mandatory deliverable and a rubric line item.
- Add a 60–90s demo GIF or Loom link at the top of the README.
- Squash nothing — the existing atomic history is an asset. Keep Conventional Commits and one
  logical change per commit.
- Delete this plan file (or move it to a `docs/` appendix) before submission if it reads as
  unfinished scope.

---

## Phase 5 — Interview preparation (parallel, no code)

The live session is 45–60 min and carries the same weight as the code.

- **Architectural defense (rehearse ~3 min):** why the LLM emits validated data, never code — with
  the security, determinism, versioning and extensibility consequences. `docs/decisions.md` already
  contains the argument; be able to give it without notes.
- **AI workflow breakdown:** what the assistants drafted vs. what you decided (`docs/ai-workflow.md`).
- **Scaling to 100,000 stores:** stateless API behind a CDN, edge-cached published storefronts,
  Postgres read replicas + tenant-aware indexes, Redis cache/rate-limit, AI generation moved to a
  queue with dedicated workers, object storage for assets, provider fallback via `AiProvider`.
- **2-week roadmap:** already in the README — keep it consistent with whatever ships here.
- **Live coding drill — rehearse each until it's under 15 minutes:**
  - _Add a testimonials section_ — already implemented; know the 3-step path (schema union → prompt
    whitelist → `SECTION_REGISTRY` row) cold, and be ready to add a genuinely new one (e.g. `faq`,
    `newsletter`) on the spot.
  - _Modify persistence_ — e.g. section-level regeneration: `PATCH /store/:id/section/:sectionId`
    validating one variant of `SectionSchema`.
  - _Add RTL_ — done in Phase 1.3; be able to explain logical properties vs. directional utilities.
  - _Introduce a new theme_ — preset palettes as data in `packages/core/src/cultural.ts`.

---

## Suggested sequencing against a 4-day clock

| Day | Phases            | Outcome                                                         |
| --- | ----------------- | --------------------------------------------------------------- |
| 1   | 0 + 1.1–1.3       | Clean toolchain, demoable publish flow, real RTL and typography |
| 2   | 1.4–1.6 + 2.1     | Full editor, dashboard round-trip, test suite                   |
| 3   | 2.2–2.4 + 3.1–3.2 | Security, performance, version history, server actions          |
| 4   | 3.3–3.4 + 4 + 5   | Realtime, multi-provider, docs, rehearsal                       |

If time compresses, cut in this order: **3.3 realtime → 3.4 multi-provider → 1.6 category filtering**.
Never cut Phase 0 (it contains DQ-adjacent items) or Phase 4 (documentation is a scored deliverable
and a stated disqualification condition).
