# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS build
RUN corepack enable
COPY . .
RUN --mount=type=cache,id=dub-pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir=/pnpm/store
ARG NEXT_PUBLIC_DUB_APP_URL
ARG NEXT_PUBLIC_DUB_SHORT_DOMAIN
ENV NEXT_PUBLIC_DUB_APP_URL=${NEXT_PUBLIC_DUB_APP_URL} \
    NEXT_PUBLIC_DUB_SHORT_DOMAIN=${NEXT_PUBLIC_DUB_SHORT_DOMAIN}
RUN --mount=type=cache,id=dub-next-cache,target=/app/apps/web/.next/cache \
    test -n "$NEXT_PUBLIC_DUB_APP_URL" \
    && test -n "$NEXT_PUBLIC_DUB_SHORT_DOMAIN" \
    && pnpm -r --filter 'web...' run build

FROM base AS runtime
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/apps/web/.next/standalone/ ./
COPY --from=build --chown=node:node /app/apps/web/.next/static/ ./apps/web/.next/static/
COPY --from=build --chown=node:node /app/apps/web/public/ ./apps/web/public/
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
