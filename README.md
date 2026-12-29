# Tec Manage

Repair jobs, rental printers, meters, billing and spare parts for one shop. One Next.js app in [`web/`](web/).
What each page does, for staff: [SYSTEM_SPEC.md](SYSTEM_SPEC.md) (Thai).

The previous system left the repository on 2026-12-29. Its last committed state is commit `f04c66d`.

The app runs on http://localhost:3000, and on http://localhost:3100 during development.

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

4. Create the first admin: `npm run seed` with `SEED_EMAIL` and `SEED_PASSWORD`.

5. `npm run dev`, or for production `npm run build` and `npm start`.

## Docker

From `web/`, copy `.env.docker.example` to `.env.docker`, fill it in, then:

```bash
docker compose --env-file .env.docker up -d --build
```

This starts MySQL, creates the tables and serves the app on port 3000. To create the first admin:

```bash
docker compose --env-file .env.docker run --rm -e SEED_EMAIL=... -e SEED_PASSWORD=... migrate node prisma/seed.mjs
```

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
