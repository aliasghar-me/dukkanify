# Deployment

Dukkanify is two deployable units with different runtime shapes, so they do not
go to the same place.

| Unit            | Shape                                      | Host                                          |
| --------------- | ------------------------------------------ | --------------------------------------------- |
| `apps/web`      | Next.js — serverless-friendly              | **Vercel**                                    |
| `apps/api`      | Long-lived NestJS process, pooled Postgres | Railway, Render, Fly.io, ECS — **not Vercel** |
| `packages/core` | Build-time dependency of both              | not deployed                                  |

## Why the API does not go on Vercel

It is a stateful, long-lived server. Vercel's functions are per-request and
freeze between invocations, which breaks three things this API relies on:

- **Prisma's connection pool** would be re-established per cold start and leak
  connections against Postgres's `max_connections`.
- **Rate limiting and metrics** are in-process (see `docs/qa-checklist.md` §12).
  Per-instance is already a caveat on one server; on ephemeral functions it
  stops meaning anything at all.
- **SSE generation streaming** needs a connection held open for the length of a
  model call, which is exactly what a function timeout cuts short.

Any container host works without modification: `pnpm --filter @dukkanify/api build`
then `node apps/api/dist/main.js`. `/health` is the liveness probe and
`/health/ready` the readiness probe.

## Deploying the web app to Vercel

**Project settings**

| Setting                                        | Value      |
| ---------------------------------------------- | ---------- |
| Root Directory                                 | `apps/web` |
| Include source files outside of Root Directory | **on**     |
| Framework Preset                               | Next.js    |

The "include source files outside" toggle is not optional: `@dukkanify/core` is
a workspace sibling, so without it Vercel uploads only `apps/web` and the build
fails on an unresolved import.

Install and build commands come from `apps/web/vercel.json`, so they are
version-controlled rather than typed into a dashboard once and forgotten.

**How the workspace dependency gets built**

`apps/web/package.json` declares a `prebuild` script:

```json
"prebuild": "pnpm --filter @dukkanify/core build"
```

This matters because `@dukkanify/core` resolves through `main: dist/index.js`
rather than source, so `next build` alone fails with
`Module not found: Can't resolve '@dukkanify/core'` on a clean checkout.

The dependency is declared in **two** places on purpose, and they cover
different callers:

- **`prebuild`** runs before any `pnpm build` in `apps/web` — the pre-push hook,
  CI, and a developer running it by hand. It relies on pnpm's
  `enable-pre-post-scripts`, whose default has moved between major versions, so
  the repo pins it to `true` in `.npmrc` rather than inheriting whatever the
  host decides.
- **`vercel.json`'s `buildCommand`** spells the step out (`pnpm --filter
@dukkanify/core build && pnpm exec next build`) so the deploy does not depend
  on lifecycle-script behaviour at all.

Belt and braces, because the failure mode is a red deploy with an error message
that points at the wrong thing.

**Required environment variables**

| Variable              | Example                    | Notes                             |
| --------------------- | -------------------------- | --------------------------------- |
| `NEXT_PUBLIC_API_URL` | `https://api.dukkanify.ae` | No trailing slash; it is stripped |

Set it for Production, Preview and Development. `NEXT_PUBLIC_*` values are
**inlined at build time**, not read at runtime, so changing it requires a
redeploy — restarting is not enough.

`apps/web/lib/env.ts` fails the build when this is missing on Vercel rather than
falling back to `http://localhost:4000`. That fallback is right locally and
never right on a deploy: it produces a bundle that sends every visitor's browser
to their own machine, which presents as a CORS or network fault and costs far
more to diagnose than a failed build.

## After deploying, wire the two halves together

The API and web app are on different origins, so the session cookie is
cross-site. Three variables must agree or sign-in will appear to work and then
silently drop the session:

```bash
WEB_ORIGIN="https://dukkanify.vercel.app"   # exact scheme + host, no trailing slash
COOKIE_SAMESITE="none"                       # cross-site cookie
COOKIE_SECURE="true"                         # required by browsers when SameSite=None
GOOGLE_CALLBACK_URL="https://api.dukkanify.ae/auth/google/callback"
```

`WEB_ORIGIN` is also the CORS allowlist, so a mismatch shows up as a blocked
request rather than a cookie problem. The API refuses to boot on
`COOKIE_SAMESITE=none` without `COOKIE_SECURE=true`, because browsers discard
that combination silently — better a failed deploy than a login loop nobody can
reproduce.

Add the same callback URL to the Google Cloud console's authorised redirect
URIs. Preview deployments get a new hostname per branch, so either add a wildcard
origin handler or point previews at a staging API.

## Verifying a deploy

```bash
curl -fsS https://api.dukkanify.ae/health          # liveness
curl -fsS https://api.dukkanify.ae/health/ready    # database reachable
curl -fsS https://api.dukkanify.ae/health/metrics  # counters and latency
```

For the web app, open the dashboard and check the Network tab: requests should
go to the configured API origin, and the session cookie should come back on the
`/auth/me` response.

Do **not** try to verify this by grepping the built bundle for `localhost:4000`.
That string is still present after a correct build — it is the development
fallback inside `lib/env.ts`, left as unreachable code once
`process.env.NEXT_PUBLIC_API_URL` has been inlined ahead of it. Its presence
proves nothing either way. The build either failed with the message above or the
configured origin was inlined; there is no third outcome.
