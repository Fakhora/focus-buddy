# Deploying Focus Buddy to Vercel

## Why the deployed site could not sign anyone in

The Vercel project was only publishing the built frontend (`dist/`). It had no
`/api` function and no `vercel.json`, so every request to `/api/auth/me`,
`/api/auth/signup`, etc. was answered by Vercel itself with `404 NOT_FOUND`.
The frontend then showed the generic Arabic error because the response was not
JSON.

A second, related limitation: Vercel Functions have a read-only filesystem with
no persistent disk. The backend keeps its data in SQLite, so a SQLite file
inside the deployment cannot preserve accounts between requests, instances or
deployments.

## How this repository fixes it

- `api/index.js` is a Vercel Function that runs the existing backend API.
- `vercel.json` rewrites every `/api/*` request to that function and builds the
  frontend exactly as before (`dist/`).
- `server/sqlite.js` keeps local development on the bundled SQLite file but
  connects to a hosted libSQL/Turso database in production. All existing SQL is
  unchanged.
- `server/secret.js` stores the session-signing secret in the shared database
  (`app_meta`) when `SESSION_SECRET` is not set, so signed cookies stay valid
  across cold starts and instances. The local `.session-secret` file is imported
  once if it exists.
- Cookies stay `HttpOnly`, `SameSite=Lax`, `Secure` in production, 20 hours.

## Required Vercel environment variables

Set these in **Vercel → Project → Settings → Environment Variables** for
Production (and Preview if used):

| Variable | Required | Value |
| --- | --- | --- |
| `TURSO_DATABASE_URL` | yes | `libsql://<database>-<org>.turso.io` |
| `TURSO_AUTH_TOKEN` | yes | database auth token |
| `SESSION_SECRET` | optional | any long random string; if omitted one is generated and stored in the database |
| `ADMIN_EMAIL` | optional | legacy label only; it does not grant the admin role (admin access uses invite codes) |

`LIBSQL_URL` / `LIBSQL_AUTH_TOKEN` are accepted as aliases.

## 1. Create the hosted database

Using the Turso CLI (or https://turso.tech):

```bash
turso db create focus-buddy
turso db show focus-buddy --url          # TURSO_DATABASE_URL
turso db tokens create focus-buddy       # TURSO_AUTH_TOKEN
```

## 2. (Optional) copy existing local accounts and data

The local database is the source of truth for current accounts. Copy it once:

```powershell
$env:TURSO_DATABASE_URL="libsql://..."
$env:TURSO_AUTH_TOKEN="..."
npm run db:migrate
```

The migration is a safe seed (`INSERT OR IGNORE`), never creates fake users,
never deletes rows, and never overwrites data that already exists in the hosted
database. If it is interrupted, just run it again.

## 3. Deploy

```bash
vercel --prod
```

Vercel runs `npm run build` (type check + Vite build) and deploys:

- `dist/` as the static site,
- `api/index.js` as the Node.js function.

## 4. Verify the live deployment

```bash
# must be JSON with { "user": null } — not Vercel's text 404
curl -i https://focus-buddy-flax.vercel.app/api/auth/me
```

Then in a browser:

1. Create a new account.
2. Refresh the page; the account must still be signed in.
3. Sign in from a different browser/device with the same credentials.
4. Create a session and confirm it appears after a refresh and after signing in
   again.
5. Sign out and confirm `/api/auth/me` returns `{ "user": null }`.

## Notes

- No UI, colours, layout, animations or features were changed.
- Existing rooms, rewards, progressive unlocks and social data keep working.
- Real-time group-room events use an in-process event bus. With Vercel Fluid
  compute most requests reuse one instance, but events are not guaranteed to
  reach another instance. Durable cross-instance realtime would need a small
  pub/sub service; authentication and persistence do not depend on it.
- In-memory rate limits are per instance. They are a best-effort protection,
  not a security boundary.
