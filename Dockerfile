# syntax=docker/dockerfile:1
# ---------------------------------------------------------------------------
# Multi-stage image: build the SPA (shared with Vite), then a slim runtime
# that runs the API and serves the built site (single origin → no CORS, no
# CDN needed for correctness — only for speed).
#
# The optimised media (public/images, public/fonts) and the generated
# manifest (src/data/media.ts) are committed, so the build needs nothing
# from options/ (the hi-res masters stay out of the image context entirely).
# ---------------------------------------------------------------------------

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json vite.config.ts index.html ./
COPY src ./src
COPY public ./public
COPY server ./server
RUN npm run typecheck && npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY server ./server
COPY --from=build /app/dist ./dist

# Writable data dir (database, logs, backups) for the non-root user
RUN mkdir -p /app/data && chown -R node:node /app
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server/index.js"]
