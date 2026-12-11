# syntax=docker/dockerfile:1

# --- Build stage ---
FROM docker.io/oven/bun:1 AS builder

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .

ENV VITE_SPROUT_USE_MOCKS=false
RUN bun run build

# --- Runtime stage ---
FROM docker.io/oven/bun:1-alpine

WORKDIR /app

COPY --from=builder /app/.output ./.output

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000

USER bun

EXPOSE 3000

CMD ["bun", ".output/server/index.mjs"]
