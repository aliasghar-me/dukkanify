# syntax=docker/dockerfile:1

# ── deps ──────────────────────────────────────────────────────────────────
# Only the manifests, so a dependency install is cached until they change.
FROM node:20-bookworm-slim AS deps
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/core/package.json packages/core/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile

# ── build ─────────────────────────────────────────────────────────────────
FROM node:20-bookworm-slim AS build
# openssl here, not only in the runtime stage. `prisma generate` picks its
# query engine by *detecting* the OpenSSL on the machine it runs on; without it
# the detection fell back to an openssl-1.1 engine while the runtime had
# OpenSSL 3, and the container died looking for an engine that was never
# generated. The generate environment has to match the run environment.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /repo
COPY --from=deps /repo/node_modules node_modules
COPY --from=deps /repo/packages/core/node_modules packages/core/node_modules
COPY --from=deps /repo/apps/api/node_modules apps/api/node_modules
COPY . .

# The contract resolves through its compiled dist/, not its source, so it has
# to be built before anything that imports it. See CLAUDE.md build-order.
RUN pnpm --filter @dukkanify/core build
RUN pnpm --filter @dukkanify/api exec prisma generate --schema=prisma/schema.prisma
RUN pnpm --filter @dukkanify/api build

# `pnpm deploy` builds a self-contained, flat node_modules with dev
# dependencies dropped and workspace packages injected as real directories
# rather than symlinks — the symlinks would dangle once the build stage is gone.
#
# It rebuilds node_modules from the lockfile, though, so Prisma's *generated*
# client does not survive: `generate` writes it into the pnpm store, and the
# deploy output gets pnpm's empty stub instead. Without replacing it the API
# dies at import with "@prisma/client did not initialize yet".
#
# The destination is the store path, not the flat `node_modules/.prisma`.
# `@prisma/client` is a symlink into `.pnpm/`, so Node resolves its sibling
# `.prisma` relative to the *real* directory — copying to the flat path puts it
# somewhere nothing looks. Both paths exist, which is what makes this
# convincing to get wrong.
RUN pnpm --filter @dukkanify/api --prod deploy /out \
 && cp -r apps/api/dist /out/dist \
 && cp -r apps/api/prisma /out/prisma \
 && sh -c 'src=$(ls -d node_modules/.pnpm/@prisma+client*/node_modules/.prisma) \
    && dst=$(ls -d /out/node_modules/.pnpm/@prisma+client*/node_modules) \
    && rm -rf "$dst/.prisma" && cp -r "$src" "$dst/.prisma"' 

# ── runtime ───────────────────────────────────────────────────────────────
# Debian rather than Alpine, deliberately. Prisma's query engine is built
# against a specific OpenSSL, and on Alpine it resolved to an
# openssl-1.1 musl engine that modern Alpine no longer ships a libssl for —
# the container started, found its client, and then died loading the engine.
# Pinning `binaryTargets` would fix it for one architecture and break the
# other; this machine is arm64 and the VPS is not. Debian's engine is the
# default target and is multi-arch.
FROM node:20-bookworm-slim AS runtime
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /out ./

# Never root. A container that only needs to read its own bundle has no reason
# to be able to write the filesystem it is running on.
USER node
EXPOSE 4000

# The same endpoint CI polls after a deploy, so "healthy" means one thing.
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=4 \
  CMD curl -fsS http://127.0.0.1:4000/health || exit 1

CMD ["node", "dist/main.js"]
