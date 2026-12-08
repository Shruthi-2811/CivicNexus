# CivicNexus

CivicNexus is a React/Vite application with an Express REST API. The backend uses a persistent local JSON database by default, so local development does not require MongoDB Atlas.

## Requirements

- Node.js 18 or newer
- npm

## Windows setup

From the project directory, create the backend environment file:

```powershell
Copy-Item backend\.env.example backend\.env
```

Set a private, random `JWT_SECRET` in `backend\.env` before using real accounts. Keep `.env` files and `backend\data\` private; they are excluded from Git.

Install dependencies and run the backend in its own terminal:

```powershell
cd backend
npm install
npm run dev
```

The backend creates `backend\data\civicnexus.json` automatically when using local storage. Data persists across restarts. Check `http://127.0.0.1:5000/api/health` for database readiness and the effective role-verification setting.

In another terminal, run the frontend from the project directory:

```powershell
npm install
npm run dev
```

Open the Vite URL printed in the terminal. The frontend defaults to `http://127.0.0.1:5000/api`; to change it, set `VITE_API_URL` in a root `.env.local` file and restart Vite.

## Database selection

Local JSON storage is the default:

```env
DB_DRIVER=local
CIVICNEXUS_DATA_FILE=./data/civicnexus.json
```

To switch back to MongoDB Atlas, set `DB_DRIVER=mongodb`, configure `MONGODB_URI` and optionally `MONGODB_DB_NAME`, then restart the backend. The backend retains the MongoDB driver and creates indexes on startup. The local JSON adapter implements the subset of the collection interface used by the app; it is intended for development and demonstrations, not multi-instance production deployments.

## Priority configuration

Grievance priority is a rule-based, advisory score. Its factor weights and score thresholds can be adjusted in `backend\.env`; defaults and variable names are listed in `backend\.env.example`. The weights are normalized automatically, and thresholds must satisfy `critical > high > medium`. Officials remain responsible for reviewing priority and resolver recommendations.

## REST API smoke test

1. Register at `POST http://127.0.0.1:5000/api/auth/register` with JSON:

   ```json
   {
     "name": "Demo Citizen",
     "email": "citizen@example.test",
     "password": "choose-a-private-password",
     "role": "citizen",
     "village": "Example Village"
   }
   ```

2. Log in at `POST /api/auth/login` with the same email and password.
3. Copy the returned `token` and send it as `Authorization: Bearer <token>` for protected endpoints.
4. Test `GET /api/auth/me`, `POST /api/grievances`, and `GET /api/grievances/my`.
5. With the default role-verification setting, registering a Panchayat official or NGO requires verification before protected actions are available.
6. To bootstrap the first admin, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend\.env`, then run `npm run create-admin` from `backend`. The admin signs in through the same login page and approves pending accounts in the admin screen. Remove the bootstrap password from the environment after creation.

Do not use the example credentials or real personal information when testing.

## Development role verification

Role verification is enabled by default (`REQUIRE_ROLE_VERIFICATION=true`) and is always enabled when `NODE_ENV=production`. The backend loads `backend\.env` relative to its own directory, regardless of the directory used to launch it. For local development, set `REQUIRE_ROLE_VERIFICATION=false` in `backend\.env` and restart the backend. New NGO and Panchayat Official accounts are stored as verified; existing pending or rejected accounts receive effective verified access without changing their stored status. JWT authentication, account roles and admin-only authorization remain enforced.

If existing test accounts need a persistent verified status, run this from `backend` for a dry run, then add `-- --apply` to update only pending Panchayat Official and NGO users:

```powershell
npm run dev:approve-pending-roles
npm run dev:approve-pending-roles -- --apply
```

The update is optional because pending and rejected test accounts can access portals without changing stored status. It refuses to run in production or while role verification is enabled. It never changes roles or grants administrator access. Keep the production default enabled.

## Initiative proposals

Citizen proposals are submitted to `POST /api/initiatives` and persisted in the configured `initiatives` collection. The authenticated API validates all proposal fields, assigns the signed-in citizen as proposer, generates the initiative ID, and stores the initial `Pending Approval` status. Citizens can retrieve their proposals with `GET /api/data/initiatives?mine=true`; Panchayat officials review them in the Initiative Review page and update them through `PATCH /api/initiatives/:id/status`. The generic `POST /api/data/initiatives` path is intentionally disabled so all new proposals use the validated endpoint.

Citizens can view their proposal details through the authenticated `GET /api/initiatives/:id` endpoint and withdraw only proposals still in `Pending Approval` using `POST /api/initiatives/:id/withdraw`. Withdrawal preserves the record, stores `withdrawn_at`, and appends to `approval_history`; withdrawn proposals remain visible in history but cannot be reviewed or updated by Panchayat officials.

Citizens may also soft-delete only their own proposals still in `Pending Approval` with `DELETE /api/initiatives/:id`. Deleted records are retained with `deleted`, `deleted_at` and `deleted_by` fields, an embedded deletion-history event, and an `INITIATIVE_DELETED` audit log. Normal lists exclude them; verified Panchayat officials can inspect retained records with `includeDeleted=true`.

## Checks

From the project root:

```powershell
npm run typecheck
npm run build
```

From `backend`:

```powershell
npm test
```

## Community schemes and Gram Sabha meetings

Panchayat officials manage schemes and Gram Sabha meetings from **Community Resources** in their portal. Citizens and NGOs can read active schemes and meeting records from their own portals. Creating or updating records requires an authenticated Panchayat Official account that passes the environment's role-verification policy; NGO support offers remain a separate workflow.

The authenticated API is mounted at `/api/community-resources`:

- `GET /schemes` and `GET /meetings` are available to citizens, NGOs, Panchayat officials and admins.
- `POST /schemes`, `PATCH /schemes/:id`, `POST /meetings` and `PATCH /meetings/:id` are restricted to verified Panchayat officials.

## Language selection

The site defaults to English. Use the language dropdown in the header to switch between English and Tamil; the preference is saved in browser local storage and restored after refresh or navigation. To verify manually, switch to Tamil, refresh, navigate between the public/auth pages, and switch back to English. Check a narrow viewport (for example 375px) to confirm Tamil text wraps without horizontal overflow.

From `backend`:

```powershell
npm test
```

## Current implementation notes

- Prioritization, resolver matching and predictive endpoints use explainable rule-based calculations, not a trained or validated ML model.
- Predictive insights are generated from saved grievance records; they must not be interpreted as guaranteed forecasts.
- Citizens can withdraw their own unassigned grievances while they are Submitted or Pending. Withdrawal preserves the record and status history for audit, and excludes it from active lists and counts.
- Email/SMS, image-file storage, complete admin workflows, resolver self-service workflows and production-grade multi-user database concurrency are not included in this local prototype.
