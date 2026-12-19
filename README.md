# Tec Manage

Tec Manage is a **full-stack web application** (Next.js) for asset management and maintenance tracking. The repository contains two npm workspaces: `backend/` (REST API and Prisma/MySQL) and `frontend/` (Next.js UI). Both are actively developed in this repository.

## Overview

Tec Manage helps manage:

- equipment and asset records
- maintenance schedules and work orders
- spare parts and consumable stock (central warehouse and technician stock, FIFO costing, supplier claims)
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
├── backend/              # API, Prisma schema/migrations, and API tests
│   ├── src/
│   │   ├── app/api/      # REST API route handlers
│   │   ├── lib/          # shared server logic (auth, rbac, db, validation)
│   │   └── proxy.ts      # auth gate (returns 401 JSON)
│   └── prisma/           # schema + migrations + seed
├── frontend/             # Web UI, component tests, and Playwright e2e
└── README.md
```

Current inventory: 41 backend API route files, 11 backend test files (123 tests), 36 frontend unit-test files (232 tests), and 2 Playwright e2e spec files. Notifications remain on hold per the project plan.

## Services and Ports

| Service | URL / Port | Purpose |
| --- | --- | --- |
| MySQL | localhost:3002 | Main database |
| Backend API | http://localhost:3001 | REST API (Next.js Route Handlers) |
| Frontend UI | http://localhost:3000 | Web UI (Next.js) |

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
# Backend API — http://localhost:3001
cd backend
npm run dev

# Frontend UI — http://localhost:3000 (separate terminal)
cd frontend
npm run dev
```

## Environment Variables

Copy the relevant example files to local `.env` files; do not commit local env files.

### backend (`backend/.env.example`)

- `DATABASE_URL=mysql://<user>:<password>@localhost:3002/<database>`
- `NEXTAUTH_URL=http://localhost:3001`
- `AUTH_URL=http://localhost:3000` (frontend origin)
- `AUTH_SECRET`
- `NEXTAUTH_SECRET`
- `ALLOW_SELF_REGISTER` (defaults to `false`; set to `true` only to enable public registration)
- `IMPORT_DIR` (optional; defaults to `backend/imports`)
- `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` (used by `npm run seed`; defaults to `admin@demo.com`/`demo1234`)
- `MAX_PAGE_COUNTER` (optional; rejects page counter values above this threshold)

### frontend (`frontend/.env.example`)

- `BACKEND_URL` (defaults in the example to `http://127.0.0.1:3001`)
- Optional Playwright settings: `E2E_BASE_URL`, `E2E_NO_SERVER`

`NODE_ENV` and `CI` are conventional runtime/CI variables, not application secrets. `DOCKER_BUILD` is only needed when building the backend's standalone container output.

## Common Commands

### Backend

```bash
cd backend
npm run dev
npm run build
npm run lint
npm run type-check
npm test
```

### Frontend

```bash
cd frontend
npm run dev
npm run lint
npm run type-check
npm test
npm run test:e2e
```

## Notes

- The root package defines npm workspaces for `backend` and `frontend`.
- Prisma schema and seed scripts live in `backend/prisma`, and the app is set up to work with MySQL.
- Bradmin CSV/XML import parsing lives in `backend/src/lib/bradminParser.ts` and `backend/src/lib/bradminCsvParser.ts`; authentication is in `backend/src/lib/auth.ts`.

## License

This project does not currently declare a license. Add one if you plan to distribute or publish the repository.
