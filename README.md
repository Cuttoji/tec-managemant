# Tec Manage

Tec Manage is a **full-stack web application** (Next.js) for asset management and maintenance tracking. This repository is currently in the **backend development phase** — the REST API lives under `backend/src/app/api` and is built with Next.js (App Router) Route Handlers and Prisma on MySQL. The frontend/UI will be added in a later phase (in a `frontend/` workspace within this repo); this is not an API-only project.

## Overview

Tec Manage helps manage:

- equipment and asset records
- maintenance schedules and work orders
- user authentication and authorization
- CSV/XML import workflows for asset data
- dashboard reporting and operational visibility

## Tech Stack

- API: Next.js (App Router) Route Handlers, TypeScript
- Database: MySQL (Prisma)
- Auth: NextAuth (Credentials + JWT)
- Validation: Zod
- Tests: Vitest

## Project Structure

```text
.
├── package.json
├── backend/
│   ├── src/
│   │   ├── app/api/      # REST API route handlers
│   │   ├── lib/          # shared server logic (auth, rbac, db, validation)
│   │   └── proxy.ts      # auth gate (returns 401 JSON)
│   └── prisma/           # schema + migrations + seed
└── README.md
```

## Services and Ports

| Service | URL / Port | Purpose |
| --- | --- | --- |
| MySQL | localhost:3307 | Main database |
| Next.js API | http://localhost:3002 | REST API (UI in a later phase) |

## Prerequisites

- Node.js 18+
- npm
- MySQL server

## Manual Local Development

### 1) Install dependencies

```bash
npm install
```

### 2) Start the app

```bash
cd backend
npm install
npm run dev
```

The REST API runs on http://localhost:3002. All endpoints are under `/api` (health check at `/api/health`).

## Environment Variables

Local development may require these variables in your environment.

### backend

- `DATABASE_URL=mysql://<user>:<password>@localhost:3307/<database>`
- `NEXTAUTH_URL=http://localhost:3002`
- `AUTH_SECRET`
- `NEXTAUTH_SECRET`

## Common Commands

### Backend

```bash
cd backend
npm run dev
npm run build
npm run lint
npm run type-check
```

## Notes

- The root package defines an npm workspace for `backend`.
- Prisma schema and seed scripts live in `backend/prisma`, and the app is set up to work with MySQL.
- Bradmin CSV/XML import parsing lives in `backend/src/lib/bradminParser.ts` and `backend/src/lib/bradminCsvParser.ts`; authentication is in `backend/src/lib/auth.ts`.

## License

This project does not currently declare a license. Add one if you plan to distribute or publish the repository.
