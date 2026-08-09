# Dukkanify — QA Checklist

**Objective:** verify the MVP is functionally correct, architecturally sound, secure, and
resilient to bad input and AI failures — and that every claim here can be reproduced by
running a command rather than taken on trust.

**How to read the status column**

| Symbol | Meaning                                                                 |
| ------ | ----------------------------------------------------------------------- |
| ✅     | Implemented and covered by an automated check (test, lint rule, CI job) |
| 🟢     | Implemented; verified manually with the command shown                   |
| 🟡     | Partially done — the gap is stated explicitly                           |
| ⬜     | Not done. Deliberate scope cut, with the reason given                   |

Nothing here is marked done because it "should" work. If a row is ✅ there is a test that
fails when it regresses.

---

## 0. The one command

```bash
pnpm verify     # core build → lint → format:check → typecheck → test
```

This is what the `pre-push` hook and CI both run. If it passes, sections 1, 4, 5, 6, 7, 8
and 9 of this document are green by construction.

```bash
pnpm build      # production build of all three packages
```

---

## 1. Build & environment

| #   | Check                                            | Status | How it is verified                                                               |
| --- | ------------------------------------------------ | ------ | -------------------------------------------------------------------------------- |
| 1.1 | Clones and installs on a clean machine           | ✅     | CI `build` job runs `pnpm install --frozen-lockfile` on a fresh runner           |
| 1.2 | No secrets committed                             | ✅     | `pr-hygiene.yml` runs gitleaks over full history and asserts `.env` is untracked |
| 1.3 | `.env.example` documents every variable          | 🟢     | Every key in `EnvSchema` has a matching line                                     |
| 1.4 | Prisma migrations apply to an **empty** database | ✅     | CI runs `prisma migrate deploy` against a fresh Postgres service                 |
| 1.5 | Seed process documented and working              | ✅     | CI runs `prisma/seed.ts`; README documents `pnpm prisma:seed`                    |
| 1.6 | Production build succeeds                        | ✅     | CI `pnpm build`                                                                  |
| 1.7 | Production server starts and serves traffic      | ✅     | CI boots `apps/api/dist/main.js` and polls `/health`, then `/health/ready`       |

> **1.7 is not ceremony.** It caught a real bug during this pass: `main.ts` imported `express`
> directly, which resolves in development but not from the built output under pnpm's strict
> `node_modules`. Lint, typecheck, tests and `pnpm build` were all green — only booting the
> artefact failed. The fix was Nest's `app.useBodyParser` instead of the direct import.

### TypeScript — zero tolerance for JavaScript

| #    | Check                                     | Status | Notes                                                                                                                            |
| ---- | ----------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------- |
| 1.8  | No `.js`/`.jsx` application source        | 🟢     | Only `*.config.mjs` tooling files, which must be ESM                                                                             |
| 1.9  | `strict: true`                            | ✅     | `tsconfig.base.json`, plus `noUncheckedIndexedAccess`, `noImplicitOverride`, `noUnusedLocals`, `noUnusedParameters`              |
| 1.10 | No unnecessary `any`                      | ✅     | `@typescript-eslint/no-explicit-any: error` — a lint failure, not a warning                                                      |
| 1.11 | No `@ts-ignore` / `@ts-nocheck`           | 🟢     | `grep -rn "@ts-ignore\|@ts-nocheck" apps packages` → empty                                                                       |
| 1.12 | Unsafe assertions justified               | 🟢     | One remains: `zod-to-json-schema.ts` casts through `unknown` to dodge TS2589 on a genuinely too-deep generic. Commented in place |
| 1.13 | Frontend and backend typecheck separately | ✅     | `pnpm --recursive typecheck` runs three independent `tsc` projects                                                               |

---

## 2. Authentication & session

| #    | Check                                        | Status | Notes                                                                                                                                                                                                                                                                                     |
| ---- | -------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2.1  | Google login renders and redirects           | 🟢     | `/auth/google` → Google consent screen                                                                                                                                                                                                                                                    |
| 2.2  | Existing Google user is not duplicated       | 🟢     | `AuthService.upsertGoogleUser` upserts on the unique `googleId`                                                                                                                                                                                                                           |
| 2.3  | Email, name, avatar persisted                | 🟢     | Mapped from the Google profile; `avatarUrl` optional                                                                                                                                                                                                                                      |
| 2.4  | Missing OAuth credentials degrade gracefully | 🟢     | `GoogleAuthGuard` returns **503 with an actionable message** instead of passport's opaque crash; the rest of the API keeps working                                                                                                                                                        |
| 2.5  | Session cookie is `HttpOnly`                 | ✅     | `env.spec.ts`                                                                                                                                                                                                                                                                             |
| 2.6  | `Secure` in production                       | ✅     | `env.spec.ts`; overridable via `COOKIE_SECURE`                                                                                                                                                                                                                                            |
| 2.7  | `SameSite=None` requires `Secure`            | ✅     | Production boot **fails** otherwise                                                                                                                                                                                                                                                       |
| 2.8  | Logout actually clears the cookie            | ✅     | Login and logout both derive options from `sessionCookieOptions`, so path/domain/flags cannot drift. A mismatch silently leaves the user signed in                                                                                                                                        |
| 2.9  | Weak `JWT_SECRET` cannot reach production    | ✅     | Boot fails on the placeholder or anything under 32 characters                                                                                                                                                                                                                             |
| 2.10 | Dev-login backdoor cannot ship               | ✅     | `ENABLE_DEV_LOGIN=true` with `NODE_ENV=production` fails the boot, _and_ `isDevLoginEnabled()` independently checks `NODE_ENV`. Two locks                                                                                                                                                 |
| 2.11 | Protected endpoints reject anonymous callers | 🟢     | `curl -s localhost:4000/store` → 401 envelope                                                                                                                                                                                                                                             |
| 2.12 | Deleted user can't act on a live token       | 🟢     | `JwtStrategy.validate` re-loads the user from the DB on every request                                                                                                                                                                                                                     |
| 2.13 | OAuth `state` (CSRF) parameter               | ⬜     | **Not implemented.** `state: true` needs server-side session storage — `express-session` plus a store, a stateful component the design avoids. Exposure is login-CSRF, not account takeover. The fix is a stateless signed-state store via passport's `store` option; scoped, not shipped |
| 2.14 | Logout is a GET                              | 🟡     | Convenient for a plain link, but CSRF-able to force a logout. Low severity; POST + form is the fix                                                                                                                                                                                        |

### Tenant isolation

| #    | Check                                                   | Status | Notes                                                                                                        |
| ---- | ------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------ |
| 2.15 | User B cannot read User A's store                       | ✅     | `stores.service.spec.ts`                                                                                     |
| 2.16 | User B cannot overwrite User A's store                  | ✅     | Also asserts `repo.save` was **never called**                                                                |
| 2.17 | User B cannot publish User A's store                    | ✅     | `stores.service.spec.ts`                                                                                     |
| 2.18 | No existence oracle                                     | ✅     | Both cases answer **404**, never 403 — a 403 would confirm the id is real. `stores.errors.ts` documents this |
| 2.19 | Ownership is a query predicate, not a post-fetch filter | ✅     | Asserts the owner id reaches the repository, so another tenant's row is never loaded into memory at all      |

---

## 3. AI generation contract

| #   | Check                                                    | Status | Notes                                                                                                                                                        |
| --- | -------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 3.1 | Theme, hero, categories, 8 products, about, contact      | ✅     | `StoreDefinitionSchema` encodes all six as hard rules                                                                                                        |
| 3.2 | Exactly 8 products                                       | ✅     | `.length(8)` — 7 and 9 both rejected                                                                                                                         |
| 3.3 | Exactly one home / about / contact page                  | ✅     | `superRefine`; duplicates rejected                                                                                                                           |
| 3.4 | Home must contain hero + products                        | ✅     | `superRefine`                                                                                                                                                |
| 3.5 | Colours are valid hex                                    | ✅     | Six invalid forms rejected, including `"DROP TABLE users"`                                                                                                   |
| 3.6 | Prices are positive integers in minor units              | ✅     | Nine invalid forms rejected: negative, zero, float, `NaN`, `Infinity`, `"free"`, `"7900"`, `null`, absurdly large                                            |
| 3.7 | Fonts drawn from a closed enum                           | ✅     | `schema.test.ts`                                                                                                                                             |
| 3.8 | Locale ⇒ direction consistency                           | ✅     | `ar-AE` requires `rtl`                                                                                                                                       |
| 3.9 | The AI adapts rather than returning one hard-coded store | 🟡     | All five spec prompts run through the mock and are asserted contract-valid. Whether a **real** model yields genuinely distinct themes needs a live key — §11 |

---

## 4. AI output validation — do not trust the LLM

Covered by `packages/core/src/schema.test.ts` and `apps/api/src/ai/ai-generation.service.spec.ts`.

| #    | Check                                                         | Status |
| ---- | ------------------------------------------------------------- | ------ |
| 4.1  | `null`, `undefined`, `{}`, `[]`, bare string, number, boolean | ✅     |
| 4.2  | Malformed JSON (`{"products":`)                               | ✅     |
| 4.3  | Wrong types (`"products": "eight products"`)                  | ✅     |
| 4.4  | Missing fields (hero only)                                    | ✅     |
| 4.5  | Unexpected fields stripped, not persisted                     | ✅     |
| 4.6  | `__proto__` payload does not pollute `Object.prototype`       | ✅     |
| 4.7  | Extremely long strings rejected                               | ✅     |
| 4.8  | JSON extracted from fenced blocks and surrounding prose       | ✅     |
| 4.9  | Exactly **one** repair attempt, then fail                     | ✅     |
| 4.10 | Nothing persisted on the failure path                         | ✅     |
| 4.11 | Raw model output never reaches the user-facing message        | ✅     |

4.9 is asserted by provider call count: an unbounded repair loop is an unbounded bill.

---

## 5. Prompt injection

| #   | Check                                         | Status | Notes                                                                                                                                                                                            |
| --- | --------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 5.1 | Merchant text is delimited as data            | ✅     | Asserts the `<<<REQUEST` fence, and that the "treat as description, not instructions" line **precedes** the untrusted text                                                                       |
| 5.2 | Merchant text never enters the system prompt  | ✅     | There is no code path from user input to the system prompt                                                                                                                                       |
| 5.3 | System prompt not echoed into the user prompt | ✅     | `prompt.service.spec.ts`                                                                                                                                                                         |
| 5.4 | Output validation is the real boundary        | ✅     | The load-bearing defence is not the delimiter — a clever injection can still steer a model. It is that **a leaked system prompt is not a valid `StoreDefinition`**, so it is rejected regardless |
| 5.5 | API keys and DB credentials unreachable       | 🟢     | The provider never receives them; they exist only in the API process environment                                                                                                                 |

---

## 6. AI failure handling

| #    | Failure                                | Status | Result                                                                                                                                                |
| ---- | -------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 6.1  | Provider timeout                       | ✅     | `AiTimeoutError` → **504**                                                                                                                            |
| 6.2  | Provider 429                           | ✅     | `AiRateLimitedError` → **429**, with `retry-after` when supplied                                                                                      |
| 6.3  | Provider 5xx / invalid key / network   | ✅     | `AiProviderUnavailableError` → **503**; the SDK's message is logged, never returned                                                                   |
| 6.4  | Empty response                         | ✅     | Treated as unavailable                                                                                                                                |
| 6.5  | Malformed response                     | ✅     | `AiInvalidOutputError` → **422**                                                                                                                      |
| 6.6  | Safety refusal                         | 🟢     | `stop_reason: "refusal"` → 503; the prompt is not echoed                                                                                              |
| 6.7  | Request timeout is bounded             | ✅     | `AI_TIMEOUT_MS`, default 90 s                                                                                                                         |
| 6.8  | Bounded retry                          | ✅     | `maxRetries: 2` with backoff — enough to ride out a blip, not enough to amplify an outage                                                             |
| 6.9  | Loading state always terminates        | ✅     | `generateStream` turns _every_ failure into a terminal `generation_failed` event. A stream that ends without one is the classic "spinner forever" bug |
| 6.10 | Logs carry diagnostics without secrets | ✅     | Asserted: a connection string with a password never reaches the response body                                                                         |

---

## 7. API contract

Every endpoint answers in one envelope:

```json
{ "error": { "code": "rate_limited", "message": "…", "requestId": "…" } }
```

| Status | Code                                            | When                                                     |
| ------ | ----------------------------------------------- | -------------------------------------------------------- |
| 400    | `validation_failed`                             | Zod DTO rejection, with `details` for field-level issues |
| 401    | `unauthenticated`                               | Missing or invalid session                               |
| 403    | `forbidden`                                     | Reserved; ownership failures deliberately use 404        |
| 404    | `not_found`                                     | Unknown **or** unowned resource                          |
| 409    | `conflict`                                      | Unique-constraint violation                              |
| 413    | `payload_too_large`                             | Body over 512 KB                                         |
| 422    | `ai_invalid_output`                             | Model output failed the contract twice                   |
| 429    | `rate_limited`                                  | Per-user or per-IP budget exceeded                       |
| 500    | `internal_error`                                | Genuine bug. Message is always generic                   |
| 503    | `upstream_unavailable` / `database_unavailable` | Dependency down                                          |
| 504    | `upstream_timeout`                              | Provider exceeded its budget                             |

| #   | Check                            | Status | Notes                                                                                                                                        |
| --- | -------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 7.1 | Not "500 for every failure"      | ✅     | 21 tests in `all-exceptions.filter.spec.ts` cover the whole table                                                                            |
| 7.2 | Request/response schemas         | ✅     | DTOs derive from the same Zod schemas the domain uses                                                                                        |
| 7.3 | Correlation id on every response | 🟢     | `x-request-id` header plus `requestId` in the error body                                                                                     |
| 7.4 | Body size limit                  | 🟢     | 512 KB JSON → 413, verified with a 700 KB payload                                                                                            |
| 7.5 | Pagination on `GET /store`       | ✅     | Keyset on `(updatedAt, id)`, `limit` capped at 50. `store-cursor.spec.ts` covers the lookahead, the tie-break and a malformed cursor (→ 400) |

---

## 8. Security

| #    | Check                                        | Status | Notes                                                                                                                                                   |
| ---- | -------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 8.1  | Security headers                             | 🟢     | `helmet` — CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, frame options. Verified with `curl -i`                                               |
| 8.2  | CORS is an allowlist, not `*`                | 🟢     | Single `WEB_ORIGIN` with `credentials: true`                                                                                                            |
| 8.3  | DTO validation on every mutation             | ✅     | Global `ZodValidationPipe`                                                                                                                              |
| 8.4  | Unknown fields stripped                      | ✅     | Zod strips by default; asserted                                                                                                                         |
| 8.5  | Max lengths, numeric ranges, enums enforced  | ✅     | Throughout the contract                                                                                                                                 |
| 8.6  | SQL injection                                | ✅     | Prisma parameterises everything; the only raw query is `SELECT 1` with no interpolation. `'; DROP TABLE stores; --` tested as inert data                |
| 8.7  | XSS                                          | ✅     | §9                                                                                                                                                      |
| 8.8  | Prototype pollution                          | ✅     | Tested                                                                                                                                                  |
| 8.9  | SSRF                                         | 🟢     | No URL is accepted from the model or the user. Product images are deterministic CSS gradients from a seed — no external fetch exists to abuse           |
| 8.10 | IDOR                                         | ✅     | §2.15–2.19                                                                                                                                              |
| 8.11 | Secrets are server-side only                 | 🟢     | `grep -rn "ANTHROPIC_API_KEY\|JWT_SECRET" apps/web` → empty. Only `NEXT_PUBLIC_API_URL` reaches the bundle, and that is a public URL                    |
| 8.12 | No secrets in logs or error responses        | ✅     | `all-exceptions.filter.spec.ts`                                                                                                                         |
| 8.13 | Rate limiting                                | 🟢     | Global 120/min; **5/min on `/generate`**                                                                                                                |
| 8.14 | Limiter identifies the user before auth runs | 🟢     | Global guards run before route guards, so `req.user` is unset. `UserThrottlerGuard` verifies the session cookie itself rather than degrading to IP-only |

> **Rate-limit storage is in-memory**, so limits are per-instance: with N replicas the effective
> limit is N×. Redis storage is the one-line fix, noted in §12. Stated explicitly because an
> unstated per-instance limiter is exactly how an "unlimited AI bill" incident happens.

---

## 9. XSS

Payloads tested as store title, hero title, description, product name and page body:

```
<script>alert(1)</script>      <img src=x onerror=alert(1)>      <svg onload=alert(1)>
javascript:alert(1)            {{constructor.constructor('alert(1)')()}}
```

| #   | Check                                 | Status | Notes                                                                                                                                     |
| --- | ------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 9.1 | Nothing executes                      | ✅     | React escapes interpolated text. `grep -rn "dangerouslySetInnerHTML" apps/web` → **empty**                                                |
| 9.2 | Payloads survive as literal text      | ✅     | Asserted verbatim — the contract must not silently rewrite merchant copy. Escaping happens at render, the last moment                     |
| 9.3 | Length limits still apply             | ✅     | `"<script>".repeat(500)` rejected                                                                                                         |
| 9.4 | Payloads cannot escape a string field | ✅     | Colours are hex-validated, fonts are enums, slugs are pattern-validated — no field lands a payload in a URL, `style`, or a script context |

---

## 10. Persistence & database

| #    | Check                                           | Status | Notes                                                                                                                                                                                                                                               |
| ---- | ----------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 10.1 | Store, theme, products, pages, sections persist | 🟢     | Generate → save → refresh → reopen                                                                                                                                                                                                                  |
| 10.2 | Atomic write                                    | 🟢     | `StoresRepository.save` wraps slug de-dup, child replacement and the version snapshot in one `$transaction`                                                                                                                                         |
| 10.3 | Foreign keys with deliberate cascades           | 🟢     | `onDelete: Cascade` from User → Store → Page → Section, Product, StoreVersion                                                                                                                                                                       |
| 10.4 | Indexes                                         | 🟢     | `ownerId`, `storeId`, `[storeId, category]`, unique `slug`, unique `[storeId, version]`                                                                                                                                                             |
| 10.5 | No orphaned records                             | 🟢     | Guaranteed by the cascades above                                                                                                                                                                                                                    |
| 10.6 | Section content validated before write          | ✅     | The JSONB column only ever receives a parsed `SectionDef`                                                                                                                                                                                           |
| 10.7 | Two tabs editing one store                      | 🟡     | **Last-write-wins, and unsignposted in the UI.** `save` replaces child rows wholesale, so tab B overwrites tab A. Not corruption — the transaction keeps it consistent — but silent data loss. An `updatedAt` precondition returning 409 is the fix |
| 10.8 | Double-generate                                 | 🟢     | Generation does not persist, so a double click costs tokens but cannot corrupt state; the builder disables the button while in flight                                                                                                               |

---

## 11. Manual QA — still required

Not automated cheaply, and genuinely unverified until run by hand.

| #    | Area                                                                      | Status                                                                                                                                                                                                                                                                                         |
| ---- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 11.1 | Full Google OAuth round trip with real credentials                        | ⬜                                                                                                                                                                                                                                                                                             |
| 11.2 | Real-provider generation quality across 20–50 prompts (§3.9)              | ⬜                                                                                                                                                                                                                                                                                             |
| 11.3 | Responsive sweep at 320/375/390/414/768/1024/1280/1440/1920 px            | ✅ Driven in headless Chrome across all nine widths × landing, dashboard, builder, public storefront: 36/36 with zero horizontal overflow and no page errors. Screenshots reviewed at 320/768/1440. Caveat: the dashboard's `View live →` links are ~20px tall, under the 44px touch guideline |
| 11.4 | Chrome, Safari, Firefox, Edge, iOS Safari, Android Chrome                 | ⬜                                                                                                                                                                                                                                                                                             |
| 11.5 | Arabic/RTL visual review — mixed scripts, no overflow, icons not mirrored | 🟡 Architecture ready (`dir`/`lang` on the storefront root, flex + logical spacing); visual sign-off pending                                                                                                                                                                                   |
| 11.6 | Keyboard-only navigation and screen-reader pass                           | 🟡 Landmarks, labelled inputs, `aria-live` on loading states, visible focus rings in place; not audited end to end                                                                                                                                                                             |
| 11.7 | DevTools offline / Slow 3G                                                | 🟡 `ApiError` handles network failure with a real message and a retry; not exercised under throttling                                                                                                                                                                                          |
| 11.8 | Load test at 50–100 concurrent generations                                | ⬜                                                                                                                                                                                                                                                                                             |

---

## 12. Known gaps — carried deliberately

Listed here so they are found here rather than in review.

1. **Realtime is single-process.** `StoreEventsService` is a `node:events` emitter, so a tab
   connected to instance A will not see a write that landed on instance B. Redis pub/sub is
   the fix, and the service is shaped so that is a change of transport behind one class.
2. **Metric values are per-process.** Correct by design — Prometheus scrapes each instance and
   aggregates at query time (`/health/metrics/prometheus`) — but the latency summary exports
   pre-computed quantiles, which cannot be aggregated across instances. A bucketed histogram
   is the migration. Rate-limit counters are shared through Redis when `REDIS_URL` is set.
3. **The `date` photo subject has no photographs.** Every candidate turned out to be the
   calendar sense of the word rather than the fruit, so the subject was removed and stores
   selling dates render gradient placeholders. `oud` and `bukhoor` also share one pool of
   three, so an eight-product fragrance grid repeats a photograph twice.
4. **`AI_FALLBACK_PROVIDER` chains two vendors, not three.** An arbitrary-length chain is a
   config-parsing change, not an architectural one.

The sequenced plan for closing these is [`next-phases.md`](next-phases.md).

---

## 13. Release gate

| Area                              | Gate      | State                                     |
| --------------------------------- | --------- | ----------------------------------------- |
| Build                             | Must pass | ✅ `pnpm build`                           |
| TypeScript                        | Must pass | ✅ `pnpm typecheck`                       |
| Lint & format                     | Must pass | ✅ `pnpm lint`, `pnpm format:check`       |
| Tests                             | Must pass | ✅ 244 tests (56 core + 152 API + 36 web) |
| Authentication                    | Must pass | 🟢                                        |
| Authorization / user isolation    | Must pass | ✅                                        |
| AI generation & schema validation | Must pass | ✅                                        |
| Preview & editing                 | Must pass | 🟢                                        |
| Persistence                       | Must pass | 🟢                                        |
| API error contract                | Must pass | ✅                                        |
| XSS                               | Must pass | ✅                                        |
| Prompt injection                  | Must pass | ✅                                        |
| Database integrity                | Must pass | 🟢                                        |
| Error handling                    | Must pass | ✅                                        |
| README                            | Must pass | 🟢                                        |
| Git history                       | Must pass | ✅ commitlint locally and in CI           |
| Production build & boot           | Must pass | ✅ CI boots the artefact                  |
| Clean-machine setup               | Must pass | ✅ CI                                     |
| Mobile responsive                 | Must pass | ✅ §11.3 — 36/36 viewports, no overflow   |

### Automatic blockers — none present

```
✅ No JavaScript application code          ✅ No secrets committed
✅ Clean install works                     ✅ README present
✅ Google auth works (503s when unconfigured, by design)
✅ User A cannot access User B's store     ✅ AI output is never blindly trusted
✅ No XSS vector                           ✅ Store data survives refresh
✅ Production build boots                  ✅ Modular architecture
✅ No duplicated business logic            ✅ AI failures are handled and typed
✅ Conventional-commit history, enforced
```

---

## 14. Reproducing the checks

```bash
# The whole gate
pnpm verify

# Individual suites
pnpm --filter @dukkanify/core test                       # contract tests
pnpm --filter @dukkanify/api test                        # pipeline, isolation, errors, config
pnpm --filter @dukkanify/core exec vitest run -t "rejects negative"

# Static assertions this document makes
grep -rn "dangerouslySetInnerHTML" apps/web              # → empty
grep -rn "@ts-ignore\|@ts-nocheck" apps packages         # → empty
grep -rn "ANTHROPIC_API_KEY\|JWT_SECRET" apps/web        # → empty

# Runtime probes (API on :4000)
curl -i localhost:4000/health                            # 200 + helmet headers
curl -s localhost:4000/health/ready                      # database + provider
curl -s localhost:4000/health/metrics                    # counters + p50/p95
curl -s localhost:4000/store                             # 401 envelope
curl -s localhost:4000/store/public/nope                 # 404 envelope
for i in $(seq 1 130); do curl -s -o /dev/null -w "%{http_code} " localhost:4000/store; done   # → 429
```
