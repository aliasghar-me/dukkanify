# syntax=docker/dockerfile:1

FROM node:20-alpine AS deps
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/core/package.json packages/core/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile

FROM node:20-alpine AS build
RUN corepack enable
WORKDIR /repo
COPY --from=deps /repo/node_modules node_modules
COPY --from=deps /repo/packages/core/node_modules packages/core/node_modules
COPY --from=deps /repo/apps/web/node_modules apps/web/node_modules
COPY . .

# Next inlines NEXT_PUBLIC_* into the client bundle at build time, so this is a
# build argument and not a runtime variable. Getting it wrong cannot be fixed by
# restarting the container: the wrong URL is already compiled into the
# JavaScript every visitor downloads. `lib/env.ts` fails the build outright when
# it is missing from a production build, which is why there is no default here.
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN pnpm --filter @dukkanify/core build
RUN pnpm --filter @dukkanify/web build

FROM node:20-alpine AS runtime
RUN apk add --no-cache curl
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Standalone carries its own minimal node_modules, traced from actual imports —
# no pnpm store, no workspace symlinks, neither of which survive the build
# context being discarded.
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
# No public/ directory in this app — the favicon is app/icon.svg, which Next
# compiles into the route tree rather than serving as a static file.

USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=25s --retries=4 \
  CMD curl -fsS http://127.0.0.1:3000/ || exit 1

CMD ["node", "apps/web/server.js"]
