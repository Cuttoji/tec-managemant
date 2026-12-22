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
ARG BACKEND_URL=http://backend:3001
ENV DOCKER_BUILD=1 BACKEND_URL=${BACKEND_URL}
RUN npm run build --workspace=frontend

FROM node:22-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app/frontend
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000

COPY --from=builder --chown=node:node /app/frontend/.next/standalone ./
COPY --from=builder --chown=node:node /app/frontend/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
