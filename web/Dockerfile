# syntax=docker/dockerfile:1.7
FROM node:24-alpine AS deps
RUN apk add --no-cache openssl
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma prisma
RUN --mount=type=cache,target=/root/.npm npm ci

# One-shot: brings the database up to date. Also holds the import and seed scripts.
FROM deps AS migrate
COPY scripts scripts
USER node
CMD ["npx", "prisma", "migrate", "deploy"]

FROM deps AS builder
COPY . .
RUN DOCKER_BUILD=1 npm run build

FROM node:24-alpine
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 UPLOAD_DIR=/data/uploads
RUN mkdir -p /data/uploads && chown -R node:node /data
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static .next/static
USER node
VOLUME /data/uploads
EXPOSE 3000
CMD ["node", "server.js"]
