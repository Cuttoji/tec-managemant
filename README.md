# Tec Manage

Repair jobs, rental printers, meters, billing and spare parts for one shop. One Next.js app in [`web/`](web/).
What each page does, for staff: [SYSTEM_SPEC.md](SYSTEM_SPEC.md) (Thai).

`backend/` and `frontend/` are the previous system (its README: `git show 97a9b5d:README.md`), kept until the shop is sure it no longer needs them. The shop moved to the new app on 2026-12-29. The old database `tec_management` is no longer on the MySQL server; its last backup is `backend/backups/tec_management_before_20261229.sql`, which is not in git. Copy it somewhere safe before deleting `backend/`.

| | Address | Database |
| --- | --- | --- |
| New app, development | http://localhost:3100 | `tec_manage_v2` |
| New app, production | http://localhost:3000 | `tec_manage_v2` |
| Previous system | http://localhost:3000 and :3001 | `tec_management` |

The new app in production and the previous frontend both use port 3000, so only one can run.

## Set up

Needs Node.js 24 and MySQL 8 or MariaDB 10.4+.

1. Create the database and give the app's user access. Use the host your user already has (`SELECT user, host FROM mysql.user`):

   ```sql
   CREATE DATABASE tec_manage_v2 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   GRANT ALL ON tec_manage_v2.* TO 'appuser'@'localhost';
   ```

2. Copy `web/.env.example` to `web/.env` and fill it in.

3. Install and create the tables:

   ```bash
   cd web
   npm ci
   npm run migrate
   ```

4. Fill the database, one of:

   - `node scripts/import-old.mjs` copies users, customers, contracts, machines and meter readings from the previous system. It only reads the old database (address from `OLD_DATABASE_URL`, or `backend/.env.local`, or `backend/.env`). Old passwords keep working. Run it before anyone uses the new app.
   - `npm run seed` with `SEED_EMAIL` and `SEED_PASSWORD` creates the first admin of an empty system.

5. `npm run dev`, or for production `npm run build` and `npm start`.

## Docker

From `web/`, copy `.env.docker.example` to `.env.docker`, fill it in, then:

```bash
docker compose --env-file .env.docker up -d --build
```

This starts MySQL, creates the tables and serves the app on port 3000. To fill the database, run one of the two scripts in the `migrate` service:

```bash
docker compose --env-file .env.docker run --rm -e OLD_DATABASE_URL=mysql://user:password@host.docker.internal:3002/old_database migrate node scripts/import-old.mjs
docker compose --env-file .env.docker run --rm -e SEED_EMAIL=... -e SEED_PASSWORD=... migrate node prisma/seed.mjs
```

The compose file in the repository root belongs to the previous system.

## QR labels and LINE

- Set `APP_URL` to an https address that customers can open **before** printing labels. The address is part of the QR code.
- LINE needs its own official account for staff, never the one customers follow. Put its token and secret in `.env`; the steps are on the settings page. The webhook is `/api/line/webhook`.

## Back up

The database, and the photos in `web/uploads` (or `UPLOAD_DIR`; in Docker the `uploads` volume).

## Checks

From `web/`:

```bash
npm run type-check
npm run lint
npm test
npm run build
```

`npm test` covers the rules without a database. Set `TEST_DATABASE_URL` to a database whose name ends in `_test` to run the repair, stock and meter tests too. **They empty that database.**
