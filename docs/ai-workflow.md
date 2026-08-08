# AI development workflow

The assessment asks candidates to document how AI assistants were used. The honest summary: **AI was an engineering multiplier for scaffolding and boilerplate; human judgment owned the architecture, the boundaries, and every security-relevant decision.**

## The loop I used

```
Task ─▶ Architectural decision (human) ─▶ Prompt the assistant ─▶ AI draft
     ─▶ Human review (boundaries, validation, authz, data access) ─▶ Tests ─▶ Refactor ─▶ Commit
```

## What the AI drafted vs. what I owned

| AI-drafted (reviewed)                        | Human-owned (decided, then verified)                                                       |
| -------------------------------------------- | ------------------------------------------------------------------------------------------ |
| NestJS module/controller/service boilerplate | The data-not-code thesis — the whole reason the system is shaped this way                  |
| Tailwind/JSX for sections and pages          | The Zod contract and its domain rules (exactly 8 products, locale/direction, price bounds) |
| DTO wiring, Prisma query shapes              | Authorization model (derive user from token; 404 on foreign store)                         |
| README/docs first drafts                     | The provider abstraction boundary and the repair-then-fail policy                          |

## Representative prompts

**Module scaffolding**

> "Implement a NestJS Stores module using dependency injection. Keep the controller thin; business logic in the service; database access behind a repository abstraction. No new external dependencies."

_Review:_ I checked the dependency boundaries, added the ownership check in the service (not the controller), and made the repository wrap the save + version-snapshot in one transaction.

**The contract**

> "Write a Zod schema for a store definition: theme (hex palette + font enums), exactly 8 products with positive integer minor-unit prices, a section discriminated union (hero/categories/products/richText/contact/testimonials), and three pages (home/about/contact) where home must contain a hero and a products section."

_Review:_ I added the cross-field `superRefine` rules (locale ⇒ direction, exactly one of each page type) that a naive schema misses — these are the rules that actually make the output trustworthy.

## Where the assistant was wrong, and how that was caught

The honest part of an AI-workflow log is the failures. Every item below was
generated or left in place by an assistant, looked correct in review, and was
caught only by _running_ the thing.

| Defect                                                                                             | Why review missed it                                                                                      | What caught it                                                 |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `Store.status` was never set to `"published"`, so every public storefront 404'd                    | The publish filter and the save path are in different files and each reads correctly on its own           | Following the demo path end to end: save → open the public URL |
| The API crashed at boot with the shipped `.env.example`, because `?? "missing"` doesn't catch `""` | `??` looks like a null guard; the empty string only arrives from a config file nobody reads in review     | Starting the server with the documented setup                  |
| Two type errors hidden for the life of the repo                                                    | `apps/api`'s `lint` script invoked an ESLint that was never installed, so it "passed" by failing silently | Splitting `lint` from `typecheck` and running both             |
| A root `loading.tsx` turned every unknown storefront into a soft 404 (HTTP 200)                    | The not-found page renders correctly; only the status line is wrong, and nothing on screen shows it       | `curl -o /dev/null -w '%{http_code}'` on a bogus slug          |
| The storefront declared a cache tag that nothing ever invalidated                                  | `revalidateTag` is an absence, and absences don't show up in a diff                                       | Publishing a change and watching the page not update           |
| An Arabic store was assigned Playfair Display, which has no Arabic glyphs                          | Both the locale and the font validate; nothing connects them                                              | Generating an `ar-AE` store and reading the theme it produced  |

The pattern is consistent: the assistant is reliable at code that is _locally_
correct and unreliable at invariants that span two files, a config file, or a
build step. Reviewing the diff catches the first kind. Only executing the system
catches the second.

## Prompting practices that changed the outcome

- **Ask for the failure path explicitly.** "Handle provider errors" produces a
  `try/catch`. "What does the client see when the vendor times out mid-stream,
  and does the loading state ever clear?" produces the terminating error event.
- **Name the invariant, not the code.** "Publishing must never be a side effect
  of saving" yields a separate endpoint. "Add a status field" yields the loaded
  gun described in [`decisions.md`](decisions.md) §10.
- **Refuse the plausible-looking fix.** The first instinct for the soft-404 was
  to set a status code manually. The actual cause was a Suspense boundary three
  directories away; asking _why_ the status was already committed found it.
- **Make the schema the source of truth for UI.** Exporting the font and radius
  enums from the contract, rather than retyping them in the editor, means a new
  section type is a compile error until it is editable — the assistant cannot
  leave the editor behind the schema even if it forgets.

## Why this matters

AI makes it trivial to generate a store builder that _looks_ done. It does not, by itself, decide that the LLM should emit data instead of code, that authorization must come from the token, or that the output must be schema-validated before persistence. Those are the decisions that separate a demo from a system — and they were made and verified by a human, with tests to prove them ([`packages/core/src/schema.test.ts`](../packages/core/src/schema.test.ts)).
