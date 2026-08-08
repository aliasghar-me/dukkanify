# Dukkanify — Next Phases

> **Status: phases A–C complete.** This plan picked up where
> [`implementation-plan.md`](implementation-plan.md) (phases 0–5) closed. Every task below has
> shipped except the parts explicitly marked as carried, which are now the whole of
> [`qa-checklist.md`](qa-checklist.md) §12. Kept as the record of what was found and why the
> work was sequenced this way.

**Audit against the spec (§4), at the time this plan was written**

All nine functional requirements already shipped, along with four of five bonus capabilities.
What remained was the deliberate-gap list, rubric headroom, and doc drift.

---

## Phase A — Make the docs true again — ✅ shipped

Documentation is a scored line item and a stated disqualification condition. These were all
provable mismatches between what the docs claimed and what the code did.

- **A1** — corrected the test counts in `qa-checklist.md` and `CLAUDE.md`.
- **A2** — retired two §12 gaps that had already shipped (version restore, the OpenAI provider).
- **A3** — reconciled `CLAUDE.md`'s short gap list with §12's authoritative one.
- **A4** — documented the web test suite, which `pnpm --recursive test` was already running.
- Also corrected a README line claiming Server Actions were unimplemented. One is, for cache
  invalidation; the writes stay client-side for a documented cookie-topology reason.

## Phase B — Close the cheap gaps — ✅ shipped

- **B1 — keyset pagination on `GET /store`.** On `(updatedAt, id)`, not OFFSET: the ordering
  column changes on every save, so OFFSET would show a row twice or skip it while paging.
  Cursor decoded in the service, so a bad token is a 400 before any query runs.
- **B2 — optimistic concurrency on save.** `expectedUpdatedAt` is expressed inside the UPDATE's
  WHERE clause rather than as a read-then-write, which would still race under READ COMMITTED.
  A refused save returns 409 and the builder offers reload-or-overwrite; both outcomes stay in
  version history, which is what makes "overwrite" safe to offer.
- **B3 — OAuth `state`.** HMAC-signed under `JWT_SECRET` _and_ double-submitted through a
  short-lived cookie. Neither half is sufficient: the signature alone accepts any token this
  server issued, including one the attacker obtained legitimately. `SameSite=Strict` is
  downgraded to `Lax` for that cookie, or it is not sent on the callback navigation at all.
- **B4 — section-level regeneration.** `POST /store/:id/sections/:sectionId/regenerate`,
  under the same one-repair bound as full generation, with the section's `type` enforced rather
  than trusted. Required an API-side relational→definition mapper, since a version snapshot is a
  whole store even when the write touched one field.
- **B5 — Gemini provider.** Third vendor behind the same interface. Adding it touched the
  provider file, the module factory and the env enum; the pipeline, prompts, controller,
  persistence and client are unchanged — which is the answer to whether the abstraction earned
  its keep.

## Phase C — Rubric headroom — ✅ shipped

- **C1 — the editor, decomposed.** `InlineEditor.tsx` went from 574 lines to 69 lines of
  composition over `editor/` field groups. `BuilderClient` then became the outlier at 514, so
  its state machine moved into `useStoreBuilder` and two panels; no component now exceeds 200.
- **C2 — responsive.** Wrapping headers, a stepped type scale, `min-w-0` truncation on flex
  children, and narrower mobile gutters, across landing, dashboard, builder and storefront.
  **Carried:** no browser sign-off — this was a code-level audit (§11.3).
- **C3 — web tests.** 9 → 34. `mapStore` round-trips through the contract, `useHistory`'s
  coalescing invariants, and `lib/api.ts`'s error envelope including a non-JSON error body.
- **C4 — realtime.** `GET /store/:id/events` over SSE. Events carry the resulting `updatedAt`
  and no store data: the version lets a writer ignore the echo of its own save, and the absence
  of data means a stream authorised hours ago cannot keep serving content after access changes.
  **Carried:** single-process emitter (§12.1).
- **C5 — shared limits, scrapeable metrics.** Rate-limit counters move to Redis when
  `REDIS_URL` is set, through a Lua script so the increment and TTL read are atomic, failing
  _open_ because a cache outage should not become a total outage. Metrics deliberately did
  **not** go to Redis — Prometheus scrapes per instance and aggregates at query time, so the
  gap there was the format, not the storage.

## Phase D — Review readiness (no code, not shippable by anyone but the candidate)

The 45–60 minute session carries the same weight as the code.
[`interview-prep.md`](interview-prep.md) holds the material; what remains is rehearsal.

- **D1** — the architectural defense (the LLM emits validated data, never code) in under three
  minutes, without notes.
- **D2** — time each live-coding drill under 15 minutes from a clean tree: a new section type
  (`faq`), a persistence change, a new preset theme. RTL, testimonials and section-level
  regeneration all ship — know the three-step extension path cold and be ready for a genuinely
  new variant.
- **D3** — the 100,000-store story against `architecture.md`.
- **D4** — volunteer §12 before it is found.

---

Run `pnpm verify` before calling anything done; it is what `pre-push` and CI both run.
