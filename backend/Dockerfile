# syntax=docker/dockerfile:1.7
FROM node:22-alpine AS deps
RUN apk add --no-cache openssl
WORKDIR /app

# Install from the root workspace lockfile so npm workspace links resolve consistently.
COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
COPY backend/prisma/schema.prisma backend/prisma/schema.prisma
RUN --mount=type=cache,target=/root/.npm npm ci

FROM deps AS builder
WORKDIR /app
COPY backend backend
COPY frontend frontend
ENV DOCKER_BUILD=1
RUN npm run build --workspace=backend

FROM node:22-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app/backend
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3001

COPY --from=builder --chown=node:node /app/backend/.next/standalone ./
COPY --from=builder --chown=node:node /app/backend/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/backend/prisma ./prisma
RUN mkdir -p /app/backend/imports && chown -R node:node /app/backend
USER node
EXPOSE 3001
CMD ["node", "server.js"]
