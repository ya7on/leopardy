# Supabase authentication and access

The [Godot Web client](../frontend/docs/runtime.md) supports Telegram
and email/password sign-in. It has no registration or password reset UI.
Supabase JS persists the session in the browser. Signing out uses local scope.

Telegram uses the `custom:telegram` provider with PKCE. The redirect
returns to the site root. The [bridge](../frontend/web/auth.ts) handles
the callback itself, clears the callback URL and exchanges the code once,
passing the flow ID when present. A failed callback still checks for
an existing session before showing an error.

## Configure the project

1. In the Supabase Dashboard [GitHub integration](https://supabase.com/docs/guides/deployment/branching/github-integration),
   set the working directory to `.` and enable **Deploy to production** for
   `main`. Supabase applies the [migrations](../supabase/migrations/) and deploys
   the `get-me`, [list-games](games.md#list-games), [get-game](games.md#get-game),
   [get-board](games.md#get-board), [list-items](games.md#list-items),
   [list-players](games.md#list-players), [get-my-player](games.md#get-my-player),
   [list-my-inventory](games.md#list-my-inventory), [buy-item](games.md#buy-item)
   and [daily-roll](games.md#daily-roll)
   Edge Functions declared in [config.toml](../supabase/config.toml).
   GitHub Actions runs local tests. Vercel only builds the site.
2. Configure [Telegram Login](https://core.telegram.org/bots/telegram-login)
   as a [custom OIDC provider](https://supabase.com/docs/guides/auth/custom-oauth-providers)
   with identifier `custom:telegram`, issuer `https://oauth.telegram.org`,
   scopes `openid, profile` and **Allow users without email** enabled.
   Register the exact Supabase callback URL in BotFather. Allow first-time
   sign-ins in Supabase. Set the Site URL and allowed redirects to the site root.
3. Enable the Email provider in Supabase Auth for password sign-in.
   Provision confirmed email accounts in the Supabase Dashboard.

## Game permissions

Signing in does not grant any roles. Keep the private schema outside the
Data API and enforce permissions on the server for protected actions.

### Configure role permissions

The [RBAC migration](../supabase/migrations/20261216000000_rbac.sql) creates
the `private` schema and the role and permission tables. Local Supabase and
new GitHub preview branches load
the [RBAC seed](../supabase/seeds/rbac.sql) to grant `game.play` to `player`.

Production deployments skip the seed. To grant `game.play` in production,
run the seed in **Dashboard → SQL Editor** after the migration. It adds
the mapping only if missing and leaves other grants and assignments intact.
To revoke it, remove the row in **Table Editor → private → role_permissions**.
Players keep their role. Unless another role grants the permission, the next
`get-me` response omits it and `list-games`, `get-game`, `get-board`, `list-items`,
`list-players`, `get-my-player`, `list-my-inventory`, `buy-item` and `daily-roll`
return HTTP 403.

### Assign or revoke a role

1. After the user's first sign-in, copy their UUID from **Authentication → Users**.
2. In **Table Editor → private → user_roles**, insert a row with that UUID
   in `user_id` and `player` in `role`. Each distinct role gets its own row
   for the same UUID. Currently only `player` is defined.
3. Delete the matching row to revoke just that role.

### Access the database

Call [`getDatabase()`](../supabase/functions/_shared/db.ts) directly in the
middleware or handler that needs database access.
The first call creates a shared `Database` instance with a private `pg.Pool`
configured from `SUPABASE_DB_URL`. A missing URL returns HTTP 503. Later requests
in the same isolate reuse the instance. Only a query or transaction checks out
a connection and returns it after use. Calling `close()` shuts down the pool
and clears the shared instance so the next `getDatabase()` creates a new one.

Repositories accept the `QueryExecutor` interface, which exposes only `query()`.
Pass `getDatabase()` to a repository for a single query. For an atomic operation,
use `getDatabase().transaction(async tx => ...)` and pass `tx` to every repository call
inside the callback. A query through `getDatabase()` would borrow a separate client
outside the transaction.

When you change a database enum, update the corresponding TypeScript type.

### Require a permission

Add [`withPermission('game.play')`](../supabase/functions/_shared/middlewares/with-permission.ts)
after `withSupabase({ auth: 'user', errors: middlewareErrors })`, `withErrors()`
and any HTTP method check.
On every request, [`rbac.hasPermission`](../supabase/functions/_shared/repo/rbac.ts)
uses `SELECT EXISTS` to check whether any role assigned to `userClaims.id`
grants the required permission. Handlers use the verified `userId` to check
ownership or game membership where required. Games share boards and the item
catalog, so `get-board` and `list-items` only require `game.play` after authentication.

### Get the current user

The [Edge Function](../supabase/functions/get-me/index.ts) gets the caller's
UUID from the verified session. [`rbac.listGrants`](../supabase/functions/_shared/repo/rbac.ts)
uses the shared [`pg` pool](../supabase/functions/_shared/db.ts) for a single
query. The server connection can bypass RLS, so the query filters by
`ur.user_id = $1` with `userClaims.id` as the bound value. It returns an
empty array for a caller with no roles.

RLS is enabled without policies on `private.user_roles` and
`private.role_permissions`. Neither `anon` nor `authenticated` has direct
access to these tables. Signed-in users read their own grants through
`get-me`. Role changes take effect on the next request without a token refresh.

The response contains the UUID and distinct lists of roles and permissions.
An account without roles receives its UUID and two empty lists. A role
with no permissions still appears in `roles`.

```js
const { data, error } = await client.functions.invoke('get-me')
if (error) throw error
// Example result for a player with game.play
// { id: '00000000-0000-4000-a000-000000000001', roles: ['player'], permissions: ['game.play'] }
```

### Edge Function responses

Both Edge Functions and `handleError()` use
[`jsonResponse()`](../supabase/functions/_shared/response.ts) for JSON responses
with shared CORS headers and `Cache-Control: no-store`. The default status is
200.

### Edge Function errors

Handled errors and Supabase middleware errors return JSON with two strings,
`code` and `message`. Branch on the HTTP status and `code`.

Throw an [`AppError` subclass](../supabase/functions/_shared/error.ts) for
expected failures. Each class fixes the HTTP status, code and public message.
The optional constructor message goes to server logs only. Keep it free of
request data, credentials and SQL details. For example, throwing
`new NotFoundError('Player not found')` returns HTTP 404 with
`{"code":"NOT_FOUND","message":"Not found"}`.

[withErrors](../supabase/functions/_shared/middlewares/with-errors.ts)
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

## Local checks

Run these commands from the repository root with Docker and Node.js 24 installed.
They use Deno and the Supabase CLI via `npx`.

- `make start` starts local Supabase and applies pending migrations and seeds.
- `make check` runs `make start`, type-checks the Edge Functions, lints the
  public schema and runs the pgTAP and Deno tests. CI runs the same command.

pgTAP covers access controls, role assignments and game rules, including
the UTC day boundary.

Deno runs all `*.test.ts` files against local Supabase using `pg` for database
access. The error tests check that another user cannot move a player and
that unexpected errors return a generic HTTP 500 response.
The `get-me` test assigns and revokes a role for a signed-in user and
checks that submitting another user's ID cannot expose their grants.
The `list-games` test checks that only the caller's games appear and that
revoking the role immediately blocks access.
The `get-game` test checks the requested game and verifies that a caller
cannot use another user's ID to read a game they have not joined.
The `get-board` test checks access without game membership, empty boards
and the order and contents of the requested board's tiles.
The `list-items` test checks access without game membership and verifies
the catalog order and public fields, including items unavailable in the shop.
The `get-my-player` test checks that the player ID and last roll belong to the
caller in the requested game, including a game with no rolls.
The `list-my-inventory` test checks isolation between users and games, empty
inventories, duplicate copies and ordering by acquisition time and ID.
The `buy-item` tests cover access, concurrent purchases, free copies and
the visibility of balance and inventory updates.
The `daily-roll` test checks grants and revocation with the same token,
ownership, concurrent rolls and rollback. The RBAC test revokes `game.play`
from the role inside a transaction and rolls the change back.

Local Edge Runtime uses `oneshot` so each request loads the current code.
If a database-only stack or a stack with the previous runtime policy is
already running, run `supabase stop` once before `make check` to pick up the
new local configuration.

Tests must use local services only. HTTP tests reject redirects.

### Local sign-in

Run `make start` from the repository root. It runs the
[local user seed](../supabase/seeds/local-users.sql) separately from the
shared seeds in `config.toml` so preview and production deployments skip
the test account. Repeated runs restore the account's `player` role if
missing and leave its credentials unchanged.

Use `admin@example.test` and password `pass` in the
[local browser build](../frontend/docs/runtime.md#local-preview)
or with the local Supabase Auth endpoint. The `get-me` response
should include the `player` role and the `game.play` permission. The
seed also joins this account to one active test game on the default
board. Running it again preserves the game, player ID, position and
coins. Mock Telegram for tests.
