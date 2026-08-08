# Technical review prep

The brief schedules a 45–60 minute session: architectural defense, AI-tooling
workflow, scaling to 100,000 stores, a two-week refactoring roadmap, and a
15-minute live-coding task. This is the crib sheet — every claim below points at
code that can be opened on the call.

---

## 1. The one-minute thesis

> The interesting part is not that an LLM generated a store. It is that the LLM
> operates **inside** a controlled commerce system. It never emits code, markup,
> or a component — it emits a `StoreDefinition`, and a deterministic renderer
> owns the UI.

Five consequences, in the order they matter:

| Consequence       | Because                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Security**      | No AI-authored string is ever executed or injected as markup. The worst a hostile prompt achieves is failing validation. |
| **Reliability**   | Invalid output is rejected and repaired, never persisted — a malformed store cannot reach the database.                  |
| **Versioning**    | The store is plain data, so a snapshot is a row and restore is an insert.                                                |
| **Extensibility** | A new section type is a schema entry the type system then forces through the renderer and the editor.                    |
| **Testability**   | Correctness lives in one Zod file, so the tests that matter are pure and fast — 56 of them, no database.                 |

Anchor file: [`packages/core/src/schema.ts`](../packages/core/src/schema.ts).

---

## 2. Likely challenges, and the honest answers

**"Why not let the AI generate React code? Lovable and v0 do."**
They solve a different problem — a human reviews that output before it ships. Here
the output goes straight to a merchant's live storefront with nobody in between.
Generated code is unreviewable at that cadence, unversionable in any meaningful
sense, and impossible to render safely. Constraining the model to data means the
blast radius of a bad generation is a failed validation, not a broken shop.

**"Isn't a fixed schema limiting? What if a merchant wants something new?"**
Yes, deliberately. The schema is the product surface: adding a section type is
four small edits (§5), and the type system refuses to let me forget three of
them. The alternative — arbitrary output — trades a bounded, reviewable extension
cost for an unbounded, unreviewable failure surface.

**"How do you reduce hallucination?"**
Three layers, in order of strength: the prompt carries the JSON Schema derived
from the _same_ Zod object the validator uses, so the rules cannot drift; output
is parsed and validated; failure gets exactly one repair pass carrying the
concrete Zod issues, then throws. Not a loop — a model that cannot satisfy the
schema twice is unlikely to on the fifth try, and an unbounded repair loop is an
unbounded bill.

**"Your prompt tells the model to use Arabic fonts. What if it ignores you?"**
It gets overridden. `withArabicFonts` in
[`ai-generation.service.ts`](../apps/api/src/ai/ai-generation.service.ts) coerces
an `ar-AE` store onto Cairo/Tajawal. Worth knowing _why_ the schema can't do it:
`locale` and `direction` are overwritten during normalisation — the merchant
chooses them, not the model — so at validation time the font choice and the final
locale have not met yet. A prompt is a request; this is the enforcement.

**"Where would this break first under load?"**
Generation. It is synchronous, in the request path, and bounded only by a
90-second timeout and a 5/minute per-user limit. §4 moves it to a queue. Second
would be realtime: `StoreEventsService` is a single-process emitter, so with two
instances a tab only sees writes that happened to land on its own. Redis pub/sub
behind that one class is the fix, and it is named in §12 rather than glossed over.
Rate limiting is already shared through Redis when `REDIS_URL` is set.

---

## 3. AI-assisted workflow — what to say

The full log is [`ai-workflow.md`](ai-workflow.md). The line to lead with:

> The assistant was reliable at code that is locally correct, and unreliable at
> invariants that span two files, a config file, or a build step. Reviewing the
> diff catches the first kind. Only running the system catches the second.

Have one concrete example ready. The best is the publish bug: the repository
filtered public storefronts on `status = "published"` and nothing ever set it.
Both halves read correctly in isolation; every storefront 404'd. It was found by
following the demo path end to end, not by reading the diff.

---

## 4. Scaling to 100,000 stores

Diagram and the seven moves: [`architecture.md`](architecture.md#scaling-to-100000-stores).
Sequence them by what actually bites first, and say why the MVP does not do them
yet — a modular monolith with clean boundaries is cheap to split later and
expensive to run early.

1. **Cache published storefronts at the edge.** Highest leverage: they are read
   constantly and written rarely. The mechanism already exists — pages are tagged
   `store:<slug>` and invalidated from the Server Actions.
2. **Move generation to a queue** with dedicated workers. It is the only slow,
   expensive, failure-prone operation, and it should not share a process with
   cheap reads.
3. **Redis pub/sub** behind `StoreEventsService`, so realtime survives more than
   one instance. Rate-limit counters already share a Redis; metrics stay
   per-process on purpose and are aggregated by the Prometheus scraper, though
   the latency summary wants to become a bucketed histogram to aggregate cleanly.
4. **Postgres read replicas**, with the tenant-aware indexes already in place
   (`ownerId`, `slug`, `storeId, category`).
5. **Object storage** for real product images, replacing the deterministic
   placeholder.
6. **Provider fallback** — already built (§`FallbackProvider`); at scale it also
   wants per-tenant quotas.
7. **Split the monolith** only where a boundary is under genuine independent
   load — most likely generation first.

---

## 5. Live-coding drills

Rehearse each until it is comfortable inside 15 minutes.

### Add a section type (most likely task)

Four edits, and the compiler names three of them:

1. `packages/core/src/schema.ts` — add the variant to `SectionSchema`.
2. `apps/web/components/storefront/StoreRenderer.tsx` — add the `SECTION_REGISTRY` row.
3. `apps/web/components/builder/InlineEditor.tsx` — add the `SectionFields` case.
4. `apps/api/src/ai/prompt/prompt.service.ts` — mention it if the model should generate it.

**Say this while typing:** "I'll add it to the contract first and let the type
errors tell me where else it goes." Then show the two failures — `Record<SectionType, …>`
and `const exhaustive: never` — and fix them. That demonstrates the architecture
better than any diagram.

Testimonials is already wired, so pick something genuinely new: `faq`
(question/answer pairs) or `newsletter` (heading + placeholder + button).

### Add RTL support

Already done — be ready to explain rather than write it. `StoreRenderer` sets
real `dir` and `lang` attributes rather than a `data-*` hook, because the browser
needs `dir` to run the bidirectional algorithm and `lang` to pick a font stack
and tell a screen reader which language to speak. It is set on the store's root
element, not `<html>`, so an RTL storefront previews correctly inside the LTR
dashboard. The layout survives the flip because it uses flexbox and logical
spacing rather than left/right offsets.

### Modify persistence

Most likely ask: section-level regeneration — which now ships, so know it cold
rather than describing it. `POST /store/:id/sections/:sectionId/regenerate`
validates the model's answer against **one variant** of `SectionSchema` and
enforces that `type` did not change, because a valid section of the wrong type
would swap the renderer and the editor out from under a caller who asked for new
copy. Two non-obvious parts worth volunteering: a version snapshot is a _whole_
definition, so a partial write still needs the relational→definition mapper; and
the ownership check and the section lookup both run before the model is called,
so a bad id costs nothing.

### Add a theme

Palette and typography are already data. A preset is a constant in
`packages/core/src/cultural.ts` plus an editor picker. Note the constraint that
will come up: any new heading font must be added to `HEADING_FONTS` **and** to
the font map in `components/storefront/fonts.ts`, which is keyed by the same
union — so a font that is offered but not loadable will not compile.

---

## 6. Two-week roadmap

Week 1 — correctness and cost, in dependency order: queue-based generation;
Redis pub/sub so realtime survives more than one instance; an AI eval suite
(fixed prompts, asserted properties, tracked over model changes); a browser
sign-off on the responsive layouts.

Week 2 — scale and polish: CDN storefront delivery; object storage; read
replicas; tenant quotas; a bucketed latency histogram so percentiles aggregate
across instances; admin analytics from the metrics already collected.

---

## 7. Things to volunteer before being asked

Naming a weakness first is stronger than defending it after.

- **Realtime works within one instance only.** It is a `node:events` emitter.
  Redis pub/sub behind `StoreEventsService` is the real answer; the class is
  shaped so that is a transport swap, not a redesign.
- **The responsive layouts were never opened in a browser.** They were audited
  and fixed at the code level. Say so before someone resizes a window.
- **`POST /auth/dev-login` exists**, double-gated behind an explicit flag and a
  non-production `NODE_ENV`. It was added because the seed script promised a demo
  user that nothing could actually sign in as. Say it is a deliberate trade for
  reviewability and would not ship.
- **The rate limiter fails open** when Redis is unreachable. That is a choice,
  not an oversight: failing closed turns a cache outage into a total outage, and
  rate limiting is a cost control rather than an authorisation boundary.
- **Latency percentiles are pre-computed per instance**, so they cannot be
  averaged across replicas. A bucketed histogram is the fix.
