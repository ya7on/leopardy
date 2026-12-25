# Supabase architecture

Godot sends an email address and a password to Supabase Auth for sign-in.
Godot uses the access token of the user to call [Edge Functions](../game/api.md).
The roles `anon` and `authenticated` have no direct access to the game tables or the role tables.

Keep the `private` schema out of the Data API.

## User metadata

If `deleted_at` is null, the account must have a `username` in `auth.users.raw_user_meta_data`.
The username must be a string of 1 thru 24 characters.
It can contain only Unicode letters, decimal digits, `_`, `-` and spaces (`U+0020`).
Spaces cannot be adjacent or at the start or end of the username.
The schema also rejects characters with the Unicode property `Default_Ignorable_Code_Point` or `Extended_Pictographic`.
Different accounts can have the same username.

Before each metadata insert or update, the [trigger](../../supabase/migrations/20261216000000_rbac.sql) keeps only the fields in `properties` in the JSON schema.
It then uses `pg_jsonschema` to examine the result.
During a soft deletion, Supabase Auth sets `deleted_at` and can then remove all user metadata without this check.
The Auth response, the initial access token and `auth.identities.identity_data` can contain other fields.

## Roles and permissions

Sign-in gives the user no roles. The table `private.user_roles` connects a user to a role.
The [role seed](../../supabase/seeds/rbac.sql) gives the `player` role the `game.play` permission in `private.role_permissions`.
If you delete this pair, the role does not give this permission. Users keep the role.

The function `get-me` returns the current roles and permissions of the caller.
For each game request, [withPermission](../../supabase/functions/_shared/middlewares/with-permission.ts)
does a database check for `game.play`. The next request uses the new permissions. The user can keep the same token.

All users with `game.play` use the same boards and item catalog.
With `game.play`, the caller can use [list-users-by-ids](../../supabase/functions/list-users-by-ids/index.ts) to get public data for the specified Auth UUIDs.
The [query](../../supabase/functions/_shared/repo/users.ts) returns only `id` and `username` for accounts with a null `deleted_at`.
Game membership is not necessary for the caller or the other users.

For access to a game and its players, the caller must also be a player in the specified game.
[Private broadcasts](../game/api.md#private-broadcasts) have different rules for game events and user events.

### Give or remove the player role

If the user does not have the `player` role, add a row to `private.user_roles`.
For this row, use the Auth UUID in `user_id` and `player` in `role`.

To remove the role from this user, delete the row for this user and role.

## Ownership and writes

Row-level security does not always prevent access from server connections.

1. Get the ID of the caller from the verified `userClaims.id`. Do not use an owner ID from the request body.
2. In SQL, use the `user_id` of the caller as the filter for reads and updates of user-owned rows.
3. Get IDs for related reads, writes and broadcasts from these results.

### Updates with a primary key

For an update to a user-owned row with only the primary key, all three conditions are necessary.

| Condition | Requirement |
| --- | --- |
| User filter | A `SELECT ... FOR UPDATE` query used the `user_id` of the caller as the filter. |
| Lock | The query locked the row in the same transaction. |
| Key | The update uses the primary key from this query. |

For example, [buy-item](../../supabase/functions/buy-item/index.ts) locks the player row for the caller in the specified game.
Then it uses the player ID to subtract coins and add the item.

For [roll-dice](../../supabase/functions/roll-dice/index.ts) and [use-item](../../supabase/functions/use-item/index.ts),
the server locks the game before it locks the player.
Thus, concurrent requests do the turn check in sequence.
For rolls and purchases, the server locks the player before it calculates the new balance.

For `use-item`, the [inventory query](../../supabase/functions/_shared/repo/inventory.ts) uses two IDs to remove one copy.
It uses the copy ID from the request and the player ID from the locked row.

The [schema](../../supabase/migrations/20261217000000_games.sql) sets only the initial timestamp.

If a row has an `updated_at` field, set its value in each `UPDATE` statement.

## Database and errors

Use the shared [pg pool](../../supabase/functions/_shared/db.ts) for all SQL in Edge Functions.
For a query without a transaction, use `getDatabase()` as the first argument of the repository function.
Bind the values with `db.query()`.

The pool wrapper gets and releases a connection for each query.

For atomic changes, use the same `tx` from the `getDatabase().transaction()` callback for each query and broadcast.

A query with `getDatabase()` uses a different connection. It is not part of the transaction.

Do a missing-row check only for a necessary write that can change zero rows without an error.

An `UPDATE` can give this result.

For an expected failure, throw an instance of an [AppError](../../supabase/functions/_shared/error.ts) subclass.
For example, use `throw new ForbiddenError()`.
Let exceptions propagate.
Make HTTP responses in the handlers or middleware.
Keep credentials, SQL and request data out of error messages.

If `BEGIN`, the callback or `COMMIT` throws an exception, the transaction wrapper tries to execute `ROLLBACK`.
If `ROLLBACK` throws an exception, the wrapper discards the connection.
The wrapper throws the initial exception again.
Then `withErrors()` maps the exception to a public error.

## Schema and tests

Put schema changes in [migrations](../../supabase/migrations/) to make the same schema in an empty database.
After a change to a database enum, update the TypeScript type.

Keep the tests in [supabase/tests](../../supabase/tests/).

- Use pgTAP for SQL functions, constraints, triggers and row-level security.
- For each policy, do tests of permitted and prohibited operations with the applicable roles.
- Use Deno for tests of Edge Functions. Include tests for ownership, rollback and concurrent requests.

Run the two test suites with [the same Makefile target as CI](../development.md#supabase).
