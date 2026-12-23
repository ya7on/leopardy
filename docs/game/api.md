# Game API

Godot calls `list-games` on the [games screen](../../godot/scripts/games/games_screen.gd).
When a player opens a [game](../../godot/scripts/game/game_screen.gd), Godot calls `get-game`, then `list-players`, then `get-board`.
The client shows the data from these responses. It does not subscribe to Realtime.
Only the API gives access to rolls, purchases and inventory.

## Edge Functions

1. Put the publishable key for the project in the `apikey` header.
2. Put the bearer token of the user in the `Authorization` header.
3. Send the JSON request to `POST /functions/v1/<function>`.

All IDs are UUIDs. The server identifies the caller from the session.
For all [functions](../../supabase/functions/) other than `get-me`, the caller must have the
[`game.play` permission](../supabase/architecture.md#roles-and-permissions).

For a request with `gameId`, the caller must also be a player in that game.
Players can read their games before, during and after play.
Only active games permit [rolls and purchases](rules.md).

| Function | Necessary JSON fields | Response on success | Data and sequence |
| --- | --- | --- | --- |
| `get-me` | None | `{ id, roles, permissions }` | Auth user ID and two sorted lists of strings without duplicates |
| `list-games` | None | `{ games: Game[] }` | Games of the caller, in descending order of `startsAt`, then ascending order of `id` |
| `get-game` | `gameId` | `{ game: Game }` | One game |
| `list-players` | `gameId` | `{ players: Player[] }` | All players in ascending order of join time, then player ID |
| `get-board` | `boardId` | `{ board: Board, tiles: Tile[] }` | One board from the shared set, with tiles in ascending order of position |
| `list-items` | None | `{ items: Item[] }` | All catalog items in ascending order of `kind`, also those that players cannot buy |
| `list-my-inventory` | `gameId` | `{ inventory: InventoryItem[] }` | Copies for the caller in ascending order of `createdAt`, then `id` |
| `buy-item` | `gameId`, `itemId` | `{ player: Player, item: InventoryItem }` | Updated player and new copy |
| `roll-dice` | `gameId` | `{ value, position }` | Die value and position after the roll of the current player |

The [response types](../../supabase/functions/_shared/dto.ts) use ISO 8601 timestamps in UTC.
A game without a name has `name: null`. An empty list is `[]`.
The value of `Player.userId` is the Auth user ID.
The value of `InventoryItem.playerId` is the `Player.id` in that game.

## Errors

For [application errors](../../supabase/functions/_shared/error.ts), the response contains `code` and `message` in JSON.
If the gateway rejects the request before the function receives it, use the HTTP status.

| HTTP | Code | Cause |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Incorrect method or request fields |
| 401 | `UNAUTHORIZED` or an Auth code | Missing or invalid session |
| 403 | `FORBIDDEN` | Missing permission, game not active, incorrect turn, item unavailable for purchase or balance below the price |
| 404 | `NOT_FOUND` | Unknown game, board or item, missing game membership or a roll on an empty board |
| 500 | `INTERNAL_ERROR` | Unexpected server error |
| 503 | `SERVICE_UNAVAILABLE` | No database connection |

## Private broadcasts

[Realtime policies](../../supabase/migrations/20261219000000_realtime.sql) give clients read-only access to
[events](../../supabase/functions/_shared/events.ts).
A player with `game.play` can subscribe to `game:<gameId>` for that game.
Each user with a session can subscribe to their own `user:<userId>` topic.
The user can do this without `game.play`.

| Topic | Event | Payload | When |
| --- | --- | --- | --- |
| `game:<gameId>` | `player.updated` | `{ player: Player }` | Each roll or purchase |
| `game:<gameId>` | `game.updated` | `{ game: Game }` | Each roll, also the roll that ends the game |
| `user:<userId>` | `inventory.added` | `{ item: InventoryItem }` | Each purchase or gift that adds a copy |

Players see player IDs, Auth user IDs, positions and balances.
Only the user who gets the copy receives the inventory data.
Only the HTTP response includes the die value.

After a new connection, get the game, players and inventory again from the API.
This step gives you the updates that you missed.
