# Telegram access

The site signs in with Supabase Auth using PKCE. A successful sign-in creates a
session even for someone outside the whitelist. The WIP screen then asks
`public.has_tournament_access()` for the current user's access status.

The browser exchanges each Telegram callback code once. If another tab has
already finished the exchange, the page checks the stored session and asks the
database for access again. Without a session it keeps the sign-in button
available and listens for sign-in events from other tabs.

## Configure the project

1. In the Supabase Dashboard [GitHub integration](https://supabase.com/docs/guides/deployment/branching/github-integration),
   set the working directory to `.` and enable **Deploy to production** for
   `main`. Supabase applies the [migrations](../supabase/migrations/) and deploys
   the `get-me` and [daily-roll](games.md#daily-roll) Edge Functions declared
   in [config.toml](../supabase/config.toml).
   GitHub Actions runs local tests. Vercel only builds the site.
2. Configure [Telegram Login](https://core.telegram.org/bots/telegram-login)
   as a [custom OIDC provider](https://supabase.com/docs/guides/auth/custom-oauth-providers)
   with identifier `custom:telegram`, issuer `https://oauth.telegram.org`,
   scopes `openid, profile` and **Allow users without email** enabled.
   Register the exact Supabase callback URL in BotFather. Allow first-time
   sign-ins in Supabase. Set the Site URL and allowed redirects to the site root.
3. **Include `id` in the provider's `custom_claims_allowlist`.**
   Telegram's numeric peer ID is separate from the OIDC subject (`sub`).
   The profile scope requests this field, but Supabase only preserves
   [explicitly selected custom claims](https://github.com/supabase/auth/blob/master/openapi.yaml).
   If the setting is missing in the dashboard, use the Admin API below.
4. In Vercel, set the project root to `frontend` and provide `SUPABASE_URL`
   and `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`) before building.
   Both values are public. Keep the bot token, OAuth secret and Supabase
   secret keys out of the frontend. Rebuild after changing either variable.
5. In Supabase Dashboard → Table Editor, select the `private` schema, open
   `telegram_whitelist`, and insert the numeric user peer ID in `telegram_id`.
   The table starts empty. Delete a row to revoke access. Refresh the page
   to see the result of the next check.

## Game permissions

The whitelist controls site access. Signing in or joining the whitelist
grants no roles. The current WIP screen checks site access only.

### Configure role permissions

The [RBAC migration](../supabase/migrations/20261216000000_rbac.sql) creates
the tables and policies. Local Supabase and new GitHub preview branches load
the [RBAC seed](../supabase/seeds/rbac.sql) to grant `game.play` to `player`.

Production deployments skip the seed. To grant `game.play` in production,
run the seed in **Dashboard → SQL Editor** after the migration. It adds
the mapping only if missing and leaves other grants and assignments intact.
To revoke it, remove the row in **Table Editor → private → role_permissions**.
Players keep their role. The next `get-me` response omits the permission
unless another role grants it.

### Assign or revoke a role

1. After the user's first sign-in, copy their UUID from **Authentication → Users**.
2. In **Table Editor → private → user_roles**, insert a row with that UUID
   in `user_id` and `player` in `role`. Each distinct role gets its own row
   for the same UUID. Currently only `player` is defined.
3. Delete the matching row to revoke just that role. Removing the Telegram ID
   from the whitelist revokes site access. The user can still read their
   assigned roles and permissions through `get-me`.

### Get the current user

The [Edge Function](../supabase/functions/get-me/index.ts) gets the caller's
UUID from the verified session. It uses [`withPostgresClient`](https://github.com/supabase/server/blob/main/docs/postgres.md)
to query Postgres directly with the caller's role and verified claims.
[`rbac.listGrants`](../supabase/functions/_shared/repo/rbac.ts) loads the
caller's roles and permissions. It returns an empty array for a caller with no roles.
Pass fixed SQL to [`query`](../supabase/functions/_shared/db.ts) and supply
dynamic values separately as parameters (`$1`, `$2`, etc.).

RLS on `private.user_roles` limits reads to the caller's own assignments.
RLS on `private.role_permissions` allows only mappings for those roles.
Neither policy requires a Telegram identity or whitelist membership.
Both tables are read-only for signed-in users and stay outside the Data API.
The migration assumes that
default privileges in `private` grant no additional table access to `PUBLIC`,
`anon` or `authenticated`. Role changes take effect on the next request
without a token refresh.

The response contains the UUID and distinct lists of roles and permissions.
An account without roles receives its UUID and two empty lists. A role
with no permissions still appears in `roles`. Check site access separately
with `public.has_tournament_access()`.

```js
const { data, error } = await client.functions.invoke('get-me')
if (error) throw error
// Example result for a player with game.play
// { id: '00000000-0000-4000-a000-000000000001', roles: ['player'], permissions: ['game.play'] }
```

The snapshot stays unchanged until fetched again. Always enforce permissions
on the server when performing a protected action.

### Edge Function errors

Handled errors and Supabase middleware errors return JSON with two strings,
`code` and `message`. Branch on the HTTP status and `code`.

Throw an [`AppError` subclass](../supabase/functions/_shared/error.ts) for
expected failures. Each class fixes the HTTP status, code and public message.
The optional constructor message goes to server logs only. Keep it free of
request data, credentials and SQL details. For example, throwing
`new NotFoundError('Player not found')` returns HTTP 404 with
`{"code":"NOT_FOUND","message":"Not found"}`.

The `query` helper returns rows directly. [withErrors](../supabase/functions/_shared/middlewares/with-errors.ts)
catches exceptions from downstream middleware and the handler, including
database errors. It maps them to HTTP responses without exposing SQL details.
Supabase authentication runs first and uses `middlewareErrors` for its own
responses.

Use `InternalServerError` for a failed operation and `ServiceUnavailableError`
when a dependency is temporarily unavailable. The handler logs the original
exception with `console.error` for 5xx responses and `console.warn` for 4xx
responses. Server logs can contain sensitive data from database errors,
stack traces and nested causes. Only the fixed public message and code
are sent to the client.

The following responses apply to `get-me`.

| HTTP status | Code | Meaning |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` or a Supabase auth code | A valid user session is required. |
| 500 | `INTERNAL_ERROR` | The query or handler failed. |
| 503 | `SERVICE_UNAVAILABLE` | The database connection pool is unavailable. |

The platform can reject requests before the handler runs. Clients should
fall back to the HTTP status when the response lacks this JSON shape.

## Configure custom claims with the Admin API

Run this once from a trusted local zsh shell after installing dependencies in
`frontend`. Use your project's Supabase secret key only for this admin operation.
The prompt hides the key. The command preserves existing claim names.

```sh
cd frontend
npm ci
(
  read 'project?Supabase project ref: '
  read -rs 'key?Supabase secret key: '
  echo
  PROJECT_REF="$project" SUPABASE_SECRET_KEY="$key" node --input-type=module <<'JS'
import { createClient } from '@supabase/supabase-js'
const ref = process.env.PROJECT_REF
if (!/^[a-z0-9]+$/.test(ref)) throw Error('Invalid project ref')
const { auth } = createClient('https://' + ref + '.supabase.co', process.env.SUPABASE_SECRET_KEY)
const providers = auth.admin.customProviders
const id = 'custom:telegram'
const current = await providers.getProvider(id)
if (current.error) throw current.error
if (current.data.issuer !== 'https://oauth.telegram.org') throw Error('Unexpected issuer')
const claims = new Set(current.data.custom_claims_allowlist)
claims.add('id')
const result = await providers.updateProvider(id, { custom_claims_allowlist: [...claims] })
if (result.error) throw result.error
if (!result.data.custom_claims_allowlist?.includes('id')) throw Error('Claim was not saved')
console.log('Telegram ID capture enabled')
JS
)
```

Sign out and sign in again after changing the provider. Reloading the page
only rechecks access. A fresh Telegram login updates the stored identity.
To distinguish a missing claim from an unlisted ID, run this query in the
Dashboard SQL Editor immediately after sign-in. It checks the most recent
Telegram login across the project without printing any IDs.

```sql
SELECT i.identity_data #>> '{custom_claims,id}' IS NOT NULL AS has_peer_id,
       EXISTS (
         SELECT 1 FROM private.telegram_whitelist w
         WHERE w.telegram_id::TEXT = i.identity_data #>> '{custom_claims,id}'
       ) AS matches_list
FROM auth.identities i
WHERE i.provider = 'custom:telegram'
ORDER BY i.last_sign_in_at DESC NULLS LAST
LIMIT 1;
```

## Access boundary and local checks

Only the server reads the list. The RPC joins the caller's Auth-managed
Telegram identity to the whitelist. It takes no arguments and returns a
boolean. Missing claims deny access. Editable user metadata has no role in
authorization. Keep the private schema outside the Data API. For game actions
that require site access, enforce whitelist membership and the required
permission separately in RLS or server-side code.

Run `make check` from the repository root with Docker, Node.js and `psql`
installed. The target uses Deno via `npx` to type-check the Edge Functions
before starting local Supabase. It then runs pgTAP, Deno tests and live
local Edge Function tests. The Deno database tests read the local connection
URL from `supabase status -o json` on stdin. They exercise repositories and
transaction rollback against PostgreSQL and close the pool after each test.
The `get-me` test assigns and revokes a role for an unlisted user.
The `daily-roll` test uses a player without a Telegram
identity or role to check ownership, concurrent rolls and rollback.

Local Edge Runtime uses `oneshot` so each request loads the current code.
If a database-only stack or a stack with the previous runtime policy is
already running, run `supabase stop` once before `make check` to pick up the
new local configuration.

Tests must use local services only. Direct HTTP requests from the Node.js
tests reject redirects.

To build the site, run `npm ci` and `npm run build` in `frontend` and serve
`dist/`.
