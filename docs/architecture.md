# Architecture

## The thesis

> The important part isn't that an LLM generated a store. The important part is that **the LLM operates inside a controlled commerce system.**

The model is a planner that emits a constrained domain object. Everything downstream — validation, persistence, rendering, versioning — is deterministic code we own.

## System diagram

```
                        DUKKANIFY
                            │
                 ┌──────────┴──────────┐
             Next.js 15             NestJS 10
                 │                     │
        ┌────────┼────────┐      ┌─────┼──────┐
     Landing  Dashboard Builder Auth   AI    Stores
                    │                   │       │
              StoreRenderer        AiProvider Repository
              (section registry)       │       │
                                    Anthropic Prisma
                                        │       │
                                        └───┬───┘
                                            │
                                        PostgreSQL
                              (Users·Stores·Pages·Sections·Products·Versions)
```

## Generation flow

```
User Prompt
   ▼ PromptService (system rules + schema, user request delimited)
AiProvider.complete()            ← Anthropic | Mock (interface boundary)
   ▼
Extract JSON
   ▼ Zod: StoreDefinitionSchema.safeParse   (structure + domain rules)
   ├─ ok   → normalise → StoresRepository.save (txn) → StoreVersion snapshot
   └─ fail → 1 repair pass → still fail → throw
   ▼
StoreRenderer(store)             ← same component in builder preview & public page
```

## Why AI emits data, not code (the defense)

**"Why not let AI generate the frontend code?"**
Generated code is an untrusted, hard-to-control artifact. We constrain the model to a predefined schema instead; the renderer owns the actual components. This gives deterministic rendering, validation, security, versioning, and easy migration to new templates.

**"How do you reduce hallucinations?"**
We don't try to eliminate them at the model level — we constrain the output. The model can only produce the schema; Zod validates structure and domain rules (exactly 8 products, positive prices, locale/direction consistency) before anything persists. On failure it gets one repair attempt with the concrete errors; if it still fails we reject.

**"Why PostgreSQL / relational?"**
Users, stores, pages, sections and products are relational with real query patterns and constraints. JSONB is used only for polymorphic section _config_, still schema-validated.

**"Why NestJS?"**
Its module + DI boundaries keep auth, AI, stores and persistence isolated — extensible without becoming a monolith-in-one-service.

## Extensibility — the live-coding answer

Adding a section type (e.g. **testimonials**, already wired) is four touch-points, nothing else:

1. **Contract** — add a variant to the `SectionSchema` discriminated union in `packages/core/src/schema.ts`.
2. **Renderer** — add one row to `SECTION_REGISTRY` in `components/storefront/StoreRenderer.tsx`.
3. **Editor** — add a `case` to `SectionFields` in `components/builder/InlineEditor.tsx`.
4. **AI** — the prompt already lists allowed section types; the model can now use it.

Steps 2 and 3 are not optional and not remembered — they are enforced. `SECTION_REGISTRY` is typed
`Record<SectionType, …>`, so a missing row fails to compile, and `SectionFields` ends in a
`const exhaustive: never = section`, so an unhandled variant fails to compile too. Step 1 therefore
_forces_ the other two: the type system will not let a section type exist that the storefront cannot
render or the merchant cannot edit.

No other rendering code changes because the renderer is registry-driven. The same shape covers RTL
(a locale + direction token the renderer already honours) and new themes (palette/typography tokens,
enumerated in the contract and read by the editor's pickers).

## Scaling to 100,000 stores

```
                CDN (cached storefronts)
                     │
               Next.js edge
                     │
        ┌────────────┴────────────┐
    API cluster (stateless)   Storefront delivery
        │
 ┌──────┼─────────────┐
Redis  PostgreSQL   Generation queue
(cache/ (primary +      │
 limits) replicas)   AI workers (separate from request path)
                        │
                   Object storage (assets)
```

1. Stateless API servers behind a load balancer.
2. CDN/cache for generated (published) storefronts — they change rarely.
3. Postgres primary + read replicas; tenant-aware indexing (`ownerId`, `slug`).
4. Redis for caching and rate limiting.
5. Move generation to a queue; dedicated AI workers isolated from request serving.
6. Object storage for images/assets.
7. Provider abstraction already allows a fallback chain.

The MVP is a modular monolith on purpose. These boundaries are introduced when real traffic justifies them — not before.
