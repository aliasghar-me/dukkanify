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

---

# Production on a VPS (Docker + Caddy)

The Vercel notes above still describe a valid deployment. This section covers
the containerised deployment to a self-managed VPS, which is what
`docker-compose.prod.yml` and `.github/workflows/deploy.yml` implement.

```
                    Caddy (already on the host, serving other apps too)
                     │
   dukkanify.aliasghar.me ──────────▶ 127.0.0.1:3000   web   (Next standalone)
   api-dukkanify.aliasghar.me ──────▶ 127.0.0.1:4000   api   (NestJS)
                                                        │
                                          127.0.0.1:5432 postgres  (named volume)
                                          127.0.0.1:6379 redis
```

Nothing but Caddy listens on a public interface. Postgres and Redis are bound
to loopback in compose, so they stay private regardless of what the VPS
firewall allows.

## Caddy — append, never replace

The host's Caddyfile serves other applications. Add these two blocks; do not
rewrite the file.

```caddy
dukkanify.aliasghar.me {
	encode gzip zstd
	reverse_proxy 127.0.0.1:3000
}

api-dukkanify.aliasghar.me {
	encode gzip zstd
	reverse_proxy 127.0.0.1:4000
}
```

Then, in this order:

```bash
caddy validate --config /etc/caddy/Caddyfile   # refuses to reload a broken file
systemctl reload caddy                          # reload, not restart
curl -I https://<an existing site>              # prove the other apps still serve
```

Caddy obtains and renews the TLS certificates itself. That requires the two A
records to already point at the VPS — certificate issuance fails otherwise, and
the failure looks like a Caddy problem rather than a DNS one.

## First deploy

```bash
git clone <repo> /srv/dukkanify && cd /srv/dukkanify
git checkout prod
cp .env.production.example .env.production   # then fill it in; never commit it
docker compose -f docker-compose.prod.yml --env-file .env.production --profile migrate run --rm migrate
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

## Everyday operations

| Task                | Command                                                                        |
| ------------------- | ------------------------------------------------------------------------------ |
| Deploy              | push to `prod` — CI does the rest                                              |
| Health              | `curl https://api-dukkanify.aliasghar.me/health`                               |
| Logs                | `docker compose -f docker-compose.prod.yml logs -f api`                        |
| Restart one service | `docker compose -f docker-compose.prod.yml restart api`                        |
| Migrate             | `docker compose -f docker-compose.prod.yml --profile migrate run --rm migrate` |
| Rollback            | `git checkout <previous sha> && docker compose ... up -d --build`              |

Rollback is a redeploy of an earlier commit. It does **not** roll back the
database: `migrate deploy` is additive, so an older image must still work
against the newer schema. Write migrations that add rather than rename or drop,
and a rollback stays safe.

## Migrations

`prisma migrate deploy` only. It applies pending migrations and never rewrites
history. `migrate reset` and `db push` destroy data and must never run against
production — the deploy workflow uses neither.

## CI/CD

`.github/workflows/deploy.yml`, triggered by a push to `prod`.

```
push to prod → gate: typecheck · lint · test · build
                 │ fails ⇒ stop. The server is never contacted and the
                 │          running version keeps serving.
                 ▼
             deploy: ssh → git reset --hard origin/prod → docker build
                     → migrate deploy → up -d → wait for healthy
                 ▼
             smoke: web 200 · /health 200 · /store 401 · CORS names the frontend
```

Build happens before restart, so a broken build cannot replace a working
container. The health wait polls the container's own healthcheck rather than
sleeping a fixed interval, and dumps the API log before failing.

### Required GitHub secrets

`VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` (private key, ed25519), `VPS_PORT`
(optional, defaults to 22), `VPS_APP_DIR`.

Key authentication only. A password in CI would be readable by every workflow
run and cannot be scoped or rotated per-service.
