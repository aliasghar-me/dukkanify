# Design decisions (ADR-style)

## 1. AI emits a validated `StoreDefinition`, never code

**Decision:** the model produces a typed data object; a deterministic renderer produces the UI.
**Why:** security (no code execution), determinism, testability, versioning, and cheap extensibility. This is the backbone of the whole system.
**Consequence:** the schema is the contract everything depends on — see [`packages/core/src/schema.ts`](../packages/core/src/schema.ts).

## 2. One shared contract package (`@dukkanify/core`)

**Decision:** the Zod schema, inferred types, cultural design system and money helpers live in one package imported by both apps.
**Why:** a single source of truth means the backend validator, the AI prompt's JSON schema, the frontend renderer, and the HTTP DTOs can never drift.

## 3. Relational models + JSONB for section config (hybrid)

**Decision:** Users/Stores/Pages/Sections/Products are relational; only `Section.content` is JSONB.
**Why:** the assessment asks for structured Prisma models, and these entities are genuinely relational. Section config is legitimately polymorphic (a hero ≠ a product grid), so a typed JSON column is the honest fit — and its shape is still Zod-validated before write.

## 4. Money in minor units (integers)

**Decision:** prices are stored as `priceMinor` (fils). 79.00 AED → 7900.
**Why:** avoids floating-point rounding bugs; formatting happens at the edge via `Intl.NumberFormat`.

## 5. Provider abstraction for the AI vendor

**Decision:** everything depends on an `AiProvider` interface; `AnthropicProvider` and a deterministic `MockProvider` implement it.
**Why:** vendor independence and offline/CI/demo runs with no token spend. Swapping OpenAI/Gemini or adding a fallback chain is a provider change, not an architecture change.

## 6. Validate-then-repair, then fail

**Decision:** on schema failure, one repair pass with concrete errors; if it still fails, throw.
**Why:** bounded latency and a hard guarantee that a malformed store is never persisted.

## 7. Authorization derived from the verified token

**Decision:** every owner-scoped operation uses `@CurrentUser().id`; a foreign store id returns 404.
**Why:** closes the "trust userId from the browser" hole — an easy but critical security point.

## 8. Immutable version snapshots

**Decision:** each save appends a `StoreVersion` row holding the full validated snapshot.
**Why:** powers undo/redo and history; restore is a new version, never a destructive edit.

## 9. Streaming milestones, not raw tokens

**Decision:** SSE emits coarse stages (`theme_generated`, …), not partial JSON.
**Why:** the client renders the storefront from the final validated object; showing half-parsed JSON would be meaningless and unsafe.

## 10. Publishing is a separate action from saving

**Decision:** `PATCH /store/:id/status`, not a `status` field on the save payload.
**Why:** persisting an edit must never change whether a store is live, and taking a store live must never require re-uploading the whole definition. Collapsing the two makes "save" a loaded gun — one careless client change and a draft goes public.

## 11. Restore appends a version; it never rewinds

**Decision:** restoring v1 over v2 writes v3 containing v1's content.
**Why:** the state being restored _over_ stays recoverable. A destructive restore turns undo into a one-way door — the one operation where users most expect to be able to change their mind.
**Consequence:** snapshots are re-validated on read. That only fails if the schema tightened after the snapshot was written, which is exactly when restoring blindly would reintroduce data the current rules reject.

## 12. Failover on availability, never on content

**Decision:** `FallbackProvider` moves to the next vendor for timeouts, rate limits and outages, and rethrows immediately when a model answers with unusable content.
**Why:** bad content is not a vendor problem — the pipeline already has one repair pass for it. Failing over there would bill every vendor in the chain for a prompt unlikely to succeed anywhere, turning one user's bad request into an N-vendor cost multiplier.

## 13. Arabic fonts are enforced in normalisation, not the schema

**Decision:** an `ar-AE` store is coerced to Cairo/Tajawal after validation.
**Why:** the schema _cannot_ express it. `direction` and `locale` are overwritten during normalisation — the merchant chooses them, not the model — so at validation time the model's font choice and the final locale have not met yet. Left unenforced, a Latin-only face on an Arabic store renders with no glyphs and the browser silently substitutes one nobody chose.

## 14. Writes go through Server Actions; generation does not

**Decision:** save, publish and restore are Server Actions; generation stays a client fetch.
**Why:** only server-side code can call `revalidateTag`, and the published storefront is cached under `store:<slug>`. Generation streams SSE, which a Server Action cannot do — so it stays where streaming works. The split follows a capability, not a fashion.
