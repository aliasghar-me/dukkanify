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
