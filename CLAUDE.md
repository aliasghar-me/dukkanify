# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm install
pnpm db:up                              # Postgres 16 via docker compose (port 5432)
cp .env.example .env                    # set AI_PROVIDER=mock to run with no API key
pnpm prisma:generate && pnpm prisma:migrate
pnpm --filter @dukkanify/core build     # REQUIRED before running either app (see below)
pnpm dev                                # web :3000 + api :4000 in parallel
```

Other scripts: `pnpm dev:web` / `pnpm dev:api`, `pnpm build`, `pnpm lint`, `pnpm db:down`,
`pnpm prisma:seed` (demo user "Abdullah", lets you exercise owner-scoped endpoints without OAuth).

Tests (Vitest, no config files — defaults):

```bash
pnpm --filter @dukkanify/core test                       # the contract tests
pnpm --filter @dukkanify/core exec vitest run -t "rejects negative"   # single test by name
pnpm --filter @dukkanify/core exec vitest                # watch mode
```

`packages/core/src/schema.test.ts` is currently the only test file. Root `pnpm test` runs
`vitest run` recursively, which fails in `@dukkanify/api` because it has a `test` script but no
test files — prefer the filtered command above.

## Build-order gotchas

- `@dukkanify/core` resolves through `main: ./dist/index.js`, not source. Both apps break with
  unresolved-import errors until `pnpm --filter @dukkanify/core build` has run. When editing the
  contract during development, run `pnpm --filter @dukkanify/core dev` (tsc watch) alongside `pnpm dev`.
- `prisma/schema.prisma` lives at the **repo root** (Prisma commands run from root), but the seed
  script lives at `apps/api/prisma/seed.ts`.
- `prisma/migrations/` does not exist yet; the first `pnpm prisma:migrate` creates it.
- All three packages extend `tsconfig.base.json`, which is strict *and* enables
  `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`. Array indexing needs a
  non-null assertion or a guard.

## Architecture

**The one decision everything rests on: the LLM emits validated *data*, never code or markup.**

```
prompt → AiProvider → extract JSON → Zod validate → [1 repair pass] → normalise → Prisma txn
                                                                          ↓
                                              StoreRenderer (section registry) → UI
```

### `packages/core` is the contract

`StoreDefinitionSchema` (`packages/core/src/schema.ts`) is imported by the API validator, the
prompt builder, the HTTP DTOs, and the React renderer — one source of truth, no drift. It encodes
domain rules as `superRefine` checks: exactly 8 products, exactly one home/about/contact page,
home must contain a hero + products section, locale `ar-AE` ⇒ `direction: "rtl"`.

Also in core: `cultural.ts` (locales, currencies, the curated `CULTURAL_CATEGORIES` vocabulary the
AI must draw from) and `money.ts` (**all prices are integer minor units / fils** — 79.00 AED = 7900).

Changing the schema has four downstream effects, all automatic: the prompt's JSON schema
(`PromptService` derives it from the same Zod object via `zod-to-json-schema`), the DTO validation,
the persistence mapping, and the renderer's types.

### Adding a section type (the canonical extension)

1. Add the variant to the `SectionSchema` discriminated union in `packages/core/src/schema.ts`.
2. Whitelist/describe it in `PromptService.buildSystemPrompt` if the AI should generate it.
3. Add one row to `SECTION_REGISTRY` in `apps/web/components/storefront/StoreRenderer.tsx`.

No other rendering code changes; the registry is `Record<SectionType, Component>` so a missing
entry is a type error.

### API (`apps/api`, NestJS 10)

Modules: `auth` (Google OAuth → self-signed JWT in an httpOnly `dukkanify_session` cookie),
`ai` (provider abstraction + prompt + pipeline), `stores` (controller → service → repository),
`common/prisma` (global `PrismaService`).

- `AiController` is mounted at the **root** (`@Controller()`), so the real paths are
  `POST /generate` and `POST /generate/stream` — *not* `/ai/generate`. Parts of the README still
  say `/ai/generate`; the controller is authoritative.
- The AI provider is chosen at wire-up in `ai.module.ts` from `AI_PROVIDER` env
  (`anthropic` | anything else → `MockProvider`). Everything depends on the `AiProvider` interface
  behind the `AI_PROVIDER` symbol token, never on a vendor SDK. `MockProvider` returns a
  deterministic valid store through the identical validation + persistence path — use it for
  offline dev, CI and demos.
- `AiGenerationService.generate` gets exactly **one** repair attempt (re-prompting with the
  concrete Zod issues) and then throws. Never persist a store that failed validation.
- SSE streams coarse milestones (`theme_generated`, …), not raw tokens — the client only ever
  renders the final validated object.
- Authorization is always derived from `@CurrentUser().id` (re-loaded from the DB in
  `JwtStrategy.validate`), never from a client-supplied id. A foreign store id returns 404, not the
  other tenant's data. Keep ownership checks in `StoresService`, not the controller.
- `StoresRepository.save` wraps slug de-duplication, wholesale replacement of products/pages/
  sections, and an append-only `StoreVersion` snapshot in a single transaction.

### Web (`apps/web`, Next.js 15 App Router)

- `StoreRenderer` is used by **both** the builder's live preview and the public storefront —
  builder state is a `StoreDefinition` in memory; the public page fetches the relational payload
  and maps it back through `lib/mapStore.ts`.
- Editing is an immutable update of the `StoreDefinition`, routed through `useHistory`
  (past/present/future stacks) — that's what gives instant preview plus undo/redo with no
  AI round-trip and no DOM surgery.
- `lib/api.ts` is the only place that talks to the API; every request uses `credentials: "include"`
  for the session cookie.
- Tailwind brand colors `sand` / `oud` / `gold` sit alongside the shadcn/ui CSS-variable tokens.
  Storefront section colors come from the store's own `theme.palette` via inline styles, not
  Tailwind classes — the palette is per-store data.

### Persistence

Core entities are relational (`User → Store → Page → Section`, `Product`, `StoreVersion`); only
`Section.content` and `StoreVersion.snapshot` are JSONB, and their shape is Zod-validated before
write. See `prisma/schema.prisma` header comments and `docs/decisions.md`.

## Known gaps

- Nothing ever sets `Store.status = "published"` (rows default to `"draft"`), so
  `GET /store/public/:slug` and the `/store/[slug]` page will 404 for every saved store until a
  publish path is added or the row is flipped manually.
- Section-level regeneration is unimplemented — the builder only does full regenerates, though the
  schema supports patching a single section.
- `StoreVersion` snapshots are written but nothing reads them back (no restore/history UI).

## Reference docs

`docs/architecture.md` (system diagram, scaling story), `docs/decisions.md` (ADR-style rationale
for each of the choices above), `docs/ai-workflow.md` (how AI assistants were used to build this).
