# Game API

Godot calls `list-games` on the [games screen](../../godot/scripts/games/games_screen.gd).
Opening a [game](../../godot/scripts/game/game_screen.gd) calls `get-game`,
`list-players` and `get-board` in that order. The client displays this snapshot
without subscribing to Realtime. Rolls, purchases and inventory are available
through the API only.

## Edge Functions

Send JSON to `POST /functions/v1/<function>` with the project's publishable key
in `apikey` and the signed-in user's bearer token in `Authorization`.
All IDs are UUIDs. The server identifies the caller from the session.

Every [function](../../supabase/functions/) except `get-me` requires the
[`game.play` permission](../supabase/architecture.md#roles-and-permissions).
Requests with `gameId` also require membership in that game. Participants can
read upcoming, active and finished games. Only active games allow
[rolls and purchases](rules.md).

| Function | Required JSON fields | Success response | Scope and order |
| --- | --- | --- | --- |
| `get-me` | None | `{ id, roles, permissions }` | Auth user ID and two sorted lists of distinct strings |
| `list-games` | None | `{ games: Game[] }` | Caller's games by `startsAt` descending, then `id` ascending |
| `get-game` | `gameId` | `{ game: Game }` | One game |
| `list-players` | `gameId` | `{ players: Player[] }` | All players by join time, then player ID, both ascending |
| `get-board` | `boardId` | `{ board: Board, tiles: Tile[] }` | Any board, tiles by ascending position |
| `list-items` | None | `{ items: Item[] }` | Shared catalog by ascending `kind`, including items unavailable for purchase |
| `list-my-inventory` | `gameId` | `{ inventory: InventoryItem[] }` | Caller's copies by `createdAt`, then `id`, both ascending |
| `buy-item` | `gameId`, `itemId` | `{ player: Player, item: InventoryItem }` | Updated buyer and new copy |
| `roll-dice` | `gameId` | `{ value, position }` | Die result and final position of the current player |

The [response types](../../supabase/functions/_shared/dto.ts) use UTC ISO 8601
timestamps. An unnamed game has `name: null`. Empty lists return `[]`.
Match `Player.userId` to the Auth user ID and `InventoryItem.playerId` to
`Player.id` in that game.

## Errors

[Application errors](../../supabase/functions/_shared/error.ts) return JSON with
`code` and `message`. Use the HTTP status if the gateway rejects a request
before it reaches the function.

| HTTP | Code | Cause |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Unsupported method or invalid request fields |
| 401 | `UNAUTHORIZED` or an Auth code | Missing or invalid session |
| 403 | `FORBIDDEN` | Missing permission, inactive game, roll out of turn, item unavailable for purchase or insufficient coins |
| 404 | `NOT_FOUND` | Unknown game, board or item, missing game membership or a roll on an empty board |
| 500 | `INTERNAL_ERROR` | Unexpected server error |
| 503 | `SERVICE_UNAVAILABLE` | Database connection unavailable |

## Private broadcasts

[Realtime policies](../../supabase/migrations/20261219000000_realtime.sql)
give clients read-only access to [events](../../supabase/functions/_shared/events.ts).
Participants with `game.play` can subscribe to `game:<gameId>`. Each signed-in
user can subscribe to their own `user:<userId>` even without `game.play`.

| Topic | Event | Payload | When |
| --- | --- | --- | --- |
| `game:<gameId>` | `player.updated` | `{ player: Player }` | Every roll and purchase |
| `game:<gameId>` | `game.updated` | `{ game: Game }` | Every roll, including the winning turn |
| `user:<userId>` | `inventory.added` | `{ item: InventoryItem }` | Each purchase or awarded gift |

Participants see player IDs, Auth user IDs, positions and balances. Inventory
details stay private to the recipient. Only the HTTP response includes the
die value. After reconnecting, refresh the game, players and inventory
through the API to recover missed updates.
