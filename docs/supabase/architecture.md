# Supabase architecture

Godot signs in with email and password through Supabase Auth. It calls
[Edge Functions](../game/api.md) with the user's access token. The `anon`
and `authenticated` roles have no direct access to game or role tables.
Keep the `private` schema outside the Data API.

## Roles and permissions

Signing in grants no roles. Two assignments control access.

- To assign a role, add a row to `private.user_roles` with the account's
  Auth UUID in `user_id` and `player` in `role`. Delete that row to revoke
  the role for that account.
- The [role seed](../../supabase/seeds/rbac.sql) grants `game.play` to
  `player` in `private.role_permissions`. Deleting this pair removes the
  permission for everyone with that role. They keep the role.

`get-me` returns the signed-in user's current grants. For game requests,
[withPermission](../../supabase/functions/_shared/middlewares/with-permission.ts)
checks `game.play` in the database on every request. Revocation takes effect
on the next request with the same token.

Boards and the item catalog are shared. Access to a game and its players
also requires membership. See [private broadcasts](../game/api.md#private-broadcasts)
for the separate access rules for game and user events.

## Ownership and writes

Server connections can bypass row-level security. Take the caller's ID from
verified `userClaims.id`, never from the request body. Filter reads and
updates of user-owned rows by `user_id` in SQL. Derive IDs for related
reads, writes and broadcasts from those results.

An update may use the primary key alone if a `SELECT ... FOR UPDATE`
filtered by the caller's `user_id` locked that row in the same transaction.
Use the key returned by that query. For example, [buy-item](../../supabase/functions/buy-item/index.ts)
locks the caller's player in the requested game, then uses that player's
ID to debit coins and add the item.

[Rolls](../../supabase/functions/roll-dice/index.ts) lock the game before the
player so concurrent rolls check the turn in sequence. Both rolls and purchases
lock the player before calculating the new balance. Set `updated_at` explicitly
when updating rows that have it. The [schema](../../supabase/migrations/20261217000000_games.sql)
only sets the initial timestamp.

## Database and errors

Use the shared [pg pool](../../supabase/functions/_shared/db.ts) for all
Edge Function SQL. Pass `getDatabase()` to repositories for independent
queries. Bind values through `db.query()`. The pool wrapper borrows and
releases the connection for each query.

For atomic changes, pass the same `tx` from the `getDatabase().transaction()`
callback to every query and broadcast. A query through `getDatabase()` runs
outside that transaction. Check for a missing row only when a required
write can affect zero rows without raising an error, such as an `UPDATE`.

Throw an [AppError](../../supabase/functions/_shared/error.ts) subclass for
expected failures. Let exceptions propagate so the transaction rolls back
before `withErrors()` maps them to public errors. Build HTTP responses in
handlers or middleware. Keep credentials, SQL and request data out of error
messages.

## Schema and tests

Put schema changes in [migrations](../../supabase/migrations/) so a clean
database can reproduce them. Keep TypeScript types in sync with database enums.

In [supabase/tests](../../supabase/tests/), cover SQL functions, constraints,
triggers and row-level security with pgTAP. Test both allowed and denied
operations for each policy under the relevant roles. Use Deno for Edge Function
behavior, including ownership, rollback and concurrent requests.
Run both suites with [the same Makefile target as CI](../development.md#supabase).
