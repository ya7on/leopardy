# Supabase architecture

Godot sends an email address and a password to Supabase Auth for sign-in.
Godot uses the access token of the user to call [Edge Functions](../game/api.md).
The roles `anon` and `authenticated` have no direct access to the game tables or the role tables.

Keep the `private` schema out of the Data API.

## User metadata

If `deleted_at` is null, the account must have a `display_name` field in `auth.users.raw_user_meta_data`.
The display name must be a string of 1 thru 24 characters.
It can contain only English letters (`a-z`, `A-Z`), Russian letters (`а-я`, `А-Я`, `ё`, `Ё`), digits (`0-9`) and underscores (`_`).
Different accounts can have the same display name.

Before each metadata insert or update, the [trigger](../../supabase/migrations/20261216000000_rbac.sql) keeps only the fields in `properties` in the JSON schema.
It then uses `pg_jsonschema` to examine the result.
During a soft deletion, Supabase Auth sets `deleted_at` and can then remove all user metadata without this check.
The Auth response, the initial access token and `auth.identities.identity_data` can contain other fields.

## Roles and permissions

A verified session is necessary for game requests. No application role or permission is necessary.

The [role seed](../../supabase/seeds/rbac.sql) gives the `admin` role two permissions in `private.role_permissions`.
The `board.manage` permission is for changes to boards. The `item.manage` permission is for changes to the item catalog.
The API has no functions for these changes.

The table `private.user_roles` connects a user to a role. Sign-in gives the user no roles.
The [get-me](../../supabase/functions/get-me/index.ts) response includes the ID, roles and permissions of the caller.
For a user without a role, `roles` and `permissions` are empty arrays.

All users with a session use the same boards and item catalog.
The caller can use [list-users-by-ids](../../supabase/functions/list-users-by-ids/index.ts) to get public data for the specified Auth UUIDs.
The [query](../../supabase/functions/_shared/repo/users.ts) returns only `id` and `display_name` for accounts with a null `deleted_at`.
Game membership is not necessary for the caller or the other users.

For access to a game and its players, the caller must be a player in the specified game.
This rule also applies to users with the `admin` role.
Before the game starts, [join-game](../../supabase/functions/join-game/index.ts) can add the caller as a player with the correct join code.
[Private broadcasts](../game/api.md#private-broadcasts) have different rules for game events and user events.

## Ownership and writes

Row-level security does not always prevent access from server connections.

1. Get the ID of the caller from the verified `userClaims.id`. Do not use an owner ID from the request body.
2. In SQL, use the `user_id` of the caller as the filter for reads and updates of user-owned rows.
   For other players in the game, refer to [Magnet and penalty](#magnet-and-penalty), [Birthday](#birthday) and [Redistribution](#redistribution).
3. Get IDs for related reads, writes and broadcasts from these results.

### Updates with a primary key

For an update to a user-owned row with only the primary key, all three conditions are necessary.

| Condition | Requirement |
| --- | --- |
| ID filter | A `SELECT ... FOR UPDATE` query used the `user_id` of the caller. For other players, `use-item` used the game ID and the player ID. |
| Lock | The query locked the row in the same transaction. |
| Key | The update uses the primary key from this query. |

For example, [buy-item](../../supabase/functions/buy-item/index.ts) locks the player row for the caller in the specified game.
Then it uses the player ID to subtract coins and add the item.

For [roll-dice](../../supabase/functions/roll-dice/index.ts), [skip-turn](../../supabase/functions/skip-turn/index.ts), `buy-item` and [use-item](../../supabase/functions/use-item/index.ts),
the server locks the game before it locks the player.
Thus, concurrent requests do the turn check in sequence.
For rolls and purchases, the server locks the player before it calculates the new balance.

For `skip-turn`, the caller must be the creator of the active game.
The server compares `round` and `playerId` in the request with the values in `state` in the locked game row.
If both values agree, the server sets the next turn and sends `game.updated` in the same transaction.

For `join-game`, the server locks the game with the specified join code.
Then it examines the start time and the membership of the caller.
The server adds the player and sends `player.created` in the same transaction.

For [start-game](../../supabase/functions/start-game/index.ts), the server locks the same game row as for `join-game`.
Then it locks the player row for the caller.
The user ID must be equal to `games.created_by`, and `started_at` must be null.
The server uses `players.list` to make sure that the game has two or more players.
The server sets `started_at` and `state` in one update and sends `game.updated` in the same transaction.

For `use-item`, the [inventory query](../../supabase/functions/_shared/repo/inventory.ts) uses two IDs to remove one copy.
It uses the copy ID from the request and the player ID from the locked row.

The [schema](../../supabase/migrations/20261217000000_games.sql) sets only the initial timestamp.

If a row has an `updated_at` field, set its value in each `UPDATE` statement.

### Magnet and penalty

For `magnet` and `penalty`, `use-item` can change the balance of a different player in the same game.
For the current player, the server calls [`players.getByUserIdForUpdate`](../../supabase/functions/_shared/repo/players.ts) with the user ID from the verified session.
For the selected player, the server calls `players.getForUpdate` with `target.playerId`.
Both queries also use the ID of the locked game as a filter.
The server rejects the request if the two player IDs are the same.

The server calculates the number of coins from the locked row of the selected player.
If this number is positive, the server calls `players.update` for the selected player.
Only for `magnet`, the server then calls `players.update` for the current player.
Each call uses the ID and position from the applicable locked row.

### Birthday

For [`birthday`](../game/rules.md#birthday), `use-item` gets the player IDs and turn sequence from `players.list` for the locked game.
For each player other than the caller, the server calls `players.getForUpdate` with the player ID and the game ID.
The server uses the balance from the locked row to calculate the number of coins to subtract.
If the total is positive, the server adds it to the balance of the caller in one update.

### Redistribution

For [`redistribution`](../game/rules.md#redistribution), `use-item` gets the player IDs and turn sequence from `players.list` for the locked game.
The server keeps the lock on the row of the caller.
It locks each other row with `players.getForUpdate` and the applicable player ID and game ID.
The server calculates the new balance from the locked rows before it changes any balance.
It updates only the rows with a different balance.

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
