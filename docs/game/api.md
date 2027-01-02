# Game API

Godot calls `list-games` and `list-boards` on the [games screen](../../godot/scripts/games/games_screen.gd).
When a player opens a [game](../../godot/scripts/game/game_screen.gd), Godot calls `get-game`, then `list-players`, then `get-board`.
The [Godot board model](../../godot/scripts/models/board.gd) reads the `board` object from the response to `get-board`.
Only the API gives access to rolls, purchases and inventory.

## Edge Functions

1. Put the publishable key for the project in the `apikey` header.
2. Get the access token from the user session.
3. Set the `Authorization` header to `Bearer <access_token>`.
4. Set the `Content-Type` header to `application/json`.
5. Send the JSON request to `POST /functions/v1/<function>`.

All IDs are UUIDs. The server identifies the caller from the session.
A verified session is necessary for all [functions](../../supabase/functions/).
No [application role or permission](../supabase/architecture.md#roles-and-permissions) is necessary.

If `gameId` is necessary for a function, the caller must also be a player in the specified game.
Players can read their games before, during and after play.
In an [active game](rules.md), only the current player can roll the die, buy an item or use an item.

In the table, `ASC` puts smaller values first. `DESC` puts larger values first.
For equal values, the next key gives the sequence.

| Function | Necessary JSON fields | Response on success | Data and sequence |
| --- | --- | --- | --- |
| `get-me` | None | `{ id, roles, permissions }` | Auth user ID and two sorted lists of strings without duplicates |
| `list-users-by-ids` | `userIds` | `{ users: User[] }` | Sort keys are account creation time (`ASC`), then user ID (`ASC`) |
| `list-games` | None | `{ games: Game[] }` | Games of the caller. Sort keys are creation time (`DESC`), then game ID (`ASC`) |
| `list-boards` | None | `{ boards: Board[] }` | All boards. Sort keys are `name ASC`, then `id ASC` |
| `create-game` | `boardId` | `{ game: Game }` | New game on the specified board. The caller is the creator and the only player. |
| `join-game` | `kind`, `code` | `{ game: Game }` | Game with the specified join code |
| `start-game` | `gameId` | `{ game: Game }` | Game with the start time in `startedAt` and the current turn in `state` |
| `get-game` | `gameId` | `{ game: Game }` | One game |
| `list-players` | `gameId` | `{ players: Player[] }` | All players. Sort keys are join time (`ASC`), then player ID (`ASC`) |
| `list-effects` | `gameId` | `{ effects: Effect[] }` | All effects for all players in the game. Sort keys are `playerId ASC`, then `kind ASC` |
| `get-board` | `boardId` | `{ board: Board }` | One board from the shared set. Both arrays keep the sequence from the database. |
| `list-items` | None | `{ items: Item[] }` | All catalog items, also those with a null price. The sort key is `kind ASC` |
| `list-my-inventory` | `gameId` | `{ inventory: InventoryItem[] }` | Copies for the caller. Sort keys are `createdAt ASC`, then `id ASC` |
| `buy-item` | `gameId`, `itemId` | `{ player: Player, inventoryItem: InventoryItem }` | Updated player and new copy |
| `use-item` | `gameId`, `inventoryItemId`, `target` | `{ inventoryItemId }` | ID of the copy that the server removed from the inventory of the current player |
| `roll-dice` | `gameId` | `{ value, position }` | [Die value](rules.md#turns-and-movement) and position after the roll of the current player |
| `skip-turn` | `gameId`, `round`, `playerId` | `{ game: Game }` | Game with the next player and round in `state` |

The [response types](../../supabase/functions/_shared/dto.ts) use ISO 8601 timestamps in UTC.
An empty list is `[]`.
The value of `Player.userId` is the Auth user ID.
The value of `Game.createdBy` is the Auth user ID of the game creator.

After a player wins, [`list-effects`](../../supabase/functions/list-effects/index.ts) returns the same effects and values of `remainingTurns` as before the roll.
Each `Effect` has the same fields as the `effect` object in [`effect.applied`](#private-broadcasts).

The value of `InventoryItem.playerId` is the `Player.id` for the player in the specified game.
For `use-item`, `inventoryItemId` is the `id` of one copy in the response from `list-my-inventory`.
The response and the `inventory.removed` event give the same `inventoryItemId`.

For `list-users-by-ids`, the `userIds` array must contain 0 to 100 Auth UUIDs. This limit includes duplicates.
The response contains one `User` for each different account in the array.
The server returns no data for unknown accounts or accounts with a soft deletion.
Each `User` contains only `id` and `displayName`. The value of `User.id` is the Auth user ID.

Each [`use-item`](../../supabase/functions/use-item/index.ts) request must include a `target` object.
The value of `target.mode` must agree with `Item.targetMode` from `list-items`.
For a selection by ID, `playerId` is the `Player.id` of the selected player in this game.

| `target` | Permitted selection | Catalog item |
| --- | --- | --- |
| `{ "mode": "self" }` | Only the current player. The object cannot include `playerId`. | [`birthday`](rules.md#birthday) and [`redistribution`](rules.md#redistribution) |
| `{ "mode": "other_player", "playerId": "<uuid>" }` | A different player | [`magnet` and `penalty`](rules.md#purchases-and-gifts) |
| `{ "mode": "any_player", "playerId": "<uuid>" }` | The current player or a different player | [`cursed_dice` and `golden_dice`](rules.md#dice-effects) |

An incorrect mode or an incorrect UUID format gives HTTP 400.
For `other_player`, the ID of the current player also gives HTTP 400.
If the UUID does not identify a player in this game, the server returns HTTP 404.
For these errors, the player keeps the copy and the server sends no events.

For [`create-game`](../../supabase/functions/create-game/index.ts), `name` is optional.
If `name` is missing or `null`, the server sets `Game.name` to `null`.
If `name` has a different value, it must be a string.
The server removes whitespace from the start and the end of the string.
After this operation, the string must contain 1 thru 64 characters.
It can contain only Russian letters (`а-я`, `А-Я`, `ё`, `Ё`), English letters (`a-z`, `A-Z`), digits (`0-9`) and spaces (`U+0020`).

The server adds the game and the player in one transaction.
For each new game, `create-game` selects a random join code of six characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`.
Each game has a different code. All players in the game get the same `Game.joinCode` before, during and after play.

`create-game` does not start the game.
Before the game starts, `Game.startedAt` is `null`. After the start, it gives the start time.

HTTP responses and `game.updated` events use the same format for `Game.state`.
The fields `playerId` and `winnerId` give the `Player.id` in this game.

| `state.type` | Other fields |
| --- | --- |
| `lobby` | None |
| `player_turn` | `round` (an integer of 1 or more) and `playerId` |
| `finished` | `winnerId` |

For a new game, `create-game` sets `state` to `{"type":"lobby"}`.
At the start, `start-game` sets `state.type` to `player_turn` and `state.round` to 1.
The value of `state.playerId` is the ID of the player at index 0 in the response from `list-players`.
After a [roll or skip](rules.md#turns-and-movement), `game.updated` gives the next turn in `state`.
For a winning roll, `state.type` is `finished` and `state.winnerId` gives the ID of the winner.

For [`join-game`](../../supabase/functions/join-game/index.ts), the request must contain only `kind` and `code`.
For example, `{ "kind": "code", "code": "ABC234" }` gives the join code `ABC234`.
The only permitted value of `kind` is `"code"`.
The server removes whitespace from the start and the end of `code`.
The six characters must be from the set for `create-game`. The server also accepts lowercase letters.
An incorrect format gives HTTP 400. An unknown code gives HTTP 404.

Before the game starts, the server adds the caller as a player and returns the game.
If the caller is a player in this game, the server returns the game without changes or events.
During and after play, `join-game` gives HTTP 403 to all callers with the correct code.
This includes the game creator.

For [`start-game`](../../supabase/functions/start-game/index.ts), the caller must be a player in the game and the game creator.
If the caller is not a player, the server returns HTTP 404.
If a different player sends the request, the server returns HTTP 403.
If the creator is the only player, the server gives HTTP 403 without changes or events.
The response and the `game.updated` event contain the same game with the start time.
During and after play, a second request gives HTTP 403 without changes or events.

For [`skip-turn`](../../supabase/functions/skip-turn/index.ts), the caller must be the game creator and the game must be [active](rules.md).
The value of `state.type` must be `player_turn`.
Send `round` and `playerId` from `Game.state` for the turn to skip.
If either value differs from the current state, the server returns HTTP 403 without changes or events.
If both values agree, the server sets `Game.state` for the next turn.
The response and the `game.updated` event contain the same game.

`Board` contains `id`, `name`, `tiles` and `curve`.
The `tiles` array contains 1 to 100 tiles. Each tile contains `kind` (`bonus`, `penalty`, `gift`, `curse` or `portal`).
The tile at index 0 is at [position 1](rules.md#turns-and-movement).

Each `portal` tile must also contain `destination`. No other tile can have this field.
This field gives the index of the tile in `tiles` as an integer from 0 thru `tiles.length - 1`.
For example, the tile at position 2 is `{"kind":"portal","destination":6}`.
The server sends [`player.updated`](#private-broadcasts) for position 2 and then for position 7.
The `roll-dice` response gives position 7.

The `curve` array contains 2 to 100 points on the Bézier curve from start to finish.
Each point contains three vectors, each with coordinates `[x, y, z]`.
The `position` vector gives the location of the point.
The `in` and `out` vectors give the offsets from this point to the two control points.

## Errors

For [application errors](../../supabase/functions/_shared/error.ts), the response contains `code` and `message` in JSON.

If the gateway rejects the request before the function receives it, use the HTTP status.

The `get-me` handler has no HTTP method check. The other handlers accept only `POST`.

| HTTP | Code | Cause |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | A missing or incorrect necessary field or an HTTP method that the handler rejects |
| 401 | `UNAUTHORIZED` or an Auth code | Missing or invalid session |
| 403 | `FORBIDDEN` | `start-game` from a player other than the creator or when the creator is the only player |
| 403 | `FORBIDDEN` | `start-game` or `join-game` after the start |
| 403 | `FORBIDDEN` | `skip-turn` from a player other than the creator, game not active or incorrect round or player ID |
| 403 | `FORBIDDEN` | Game not active for a roll, purchase or item use, incorrect turn, item unavailable for purchase or balance less than the price |
| 404 | `NOT_FOUND` | Unknown game, board or item, missing game membership, missing copy or selected player outside the game |
| 500 | `INTERNAL_ERROR` | Unexpected server error |
| 503 | `SERVICE_UNAVAILABLE` | No database connection |

## Private broadcasts

[Realtime policies](../../supabase/migrations/20261219000000_realtime.sql) give clients read-only access to
[events](../../supabase/functions/_shared/events.ts).
To subscribe to `game:<gameId>`, the caller must be a player in the specified game.
A user with a session can subscribe to `user:<userId>`.
For this topic, `<userId>` must be the Auth user ID of the caller.

For topic names, use the UUID strings from the API responses. Keep the lowercase letters.

| Topic | Event | Payload | When |
| --- | --- | --- | --- |
| `game:<gameId>` | `player.created` | `{ player: Player }` | Each new player from `join-game` |
| `game:<gameId>` | `player.updated` | `{ player: Player }` | Each roll or purchase, each position or balance change from a tile and each balance change from `magnet`, `penalty`, `birthday` or `redistribution` |
| `game:<gameId>` | `game.updated` | `{ game: Game }` | Game start and each roll or skip, including the winning roll |
| `game:<gameId>` | `inventory.added` | `{ inventoryItem: InventoryItem }` | Each purchase or gift that adds a copy |
| `game:<gameId>` | `inventory.removed` | `{ inventoryItemId, playerId, itemId }` | Each `use-item` request that removes a copy |
| `game:<gameId>` | `effect.applied` | `{ effect: Effect }` | Each successful use of `cursed_dice` or `golden_dice` and each player who gets the effect from a `curse` tile |
| `game:<gameId>` | `effect.updated` | `{ effect: Effect }` | Each effect for which the server subtracts 1 from `remainingTurns`, including a result of 0 |
| `game:<gameId>` | `effect.removed` | `{ playerId, kind }` | Each effect that the server removes before a different dice effect or at the end of a turn |

The `player.updated` event contains the player ID, Auth user ID, position and balance.
Only the HTTP response includes the die value.

For each roll, the server first sends `player.updated` with the position from the die roll and the balance before the tile effect.
If a tile changes the position or balance, the server sends `player.updated` again with the new values.
If the player gets a gift, the server sends `inventory.added`.

For a [`curse` tile](rules.md#dice-effects), the server sends one `effect.applied` event for each player in the sequence from `list-players`.
If a player has `golden_dice`, the server sends `effect.removed` immediately before `effect.applied` for that player.

Then the server sends `game.updated` for the next turn or the end of the game.
If the player wins, the server sends no effect events.

For the [`cursed_dice` and `golden_dice` items](rules.md#dice-effects), the server sends `inventory.removed` first.
If the selected player has the other dice effect, the server then sends `effect.removed` for that effect.
The last event is `effect.applied` for the selected player.

The `effect` object contains `playerId` for the player with the effect, `kind` (`cursed_dice` or `golden_dice`) and `remainingTurns`.
The integer `remainingTurns` gives the number of turns that the player still has with the effect.
The server sends `effect.applied` even if `remainingTurns` stays the same.

When a roll or skip starts the next turn, the server sends `game.updated` before the `effect.updated` events for the previous player.
For each effect of that player, the server subtracts 1 from `remainingTurns` and sends `effect.updated` with the result.
After all `effect.updated` events, the server removes each effect with `remainingTurns` equal to 0 and sends `effect.removed` for that effect.

For `magnet` and `penalty`, the server sends `inventory.removed` first.
If the selected player has no coins, the server sends only `inventory.removed`.
If the selected player has coins, the server sends `player.updated` for the selected player.
Only for `magnet`, the server then sends `player.updated` for the current player.

For [`birthday`](rules.md#birthday), the server sends `inventory.removed` first.
If no player gives coins, the server sends only `inventory.removed`.
For each player who gives coins, the server sends `player.updated` in the sequence from `list-players`.
If the current player gets coins, the server then sends one `player.updated` for that player.

For [`redistribution`](rules.md#redistribution), the server sends `inventory.removed` first.
Then it sends one `player.updated` for each balance change, in the sequence from `list-players`.
If all balances stay the same, the server sends only `inventory.removed`.

All subscribers to `game:<gameId>` receive the inventory events.
In `inventory.added`, `inventoryItem.playerId` identifies the player that receives the copy.
In `inventory.removed`, `playerId` identifies the player that used the copy.
`inventoryItemId` identifies the copy and `itemId` identifies the catalog item.
A subscription to `user:<userId>` does not give access to game data.

To get the current game data, the caller must be a player in the specified game.

After the server accepts the subscription to `game:<gameId>` again, use the `gameId` from this topic for these requests.

1. Get the game with `get-game`.
2. Get the players with `list-players`.
3. Get the inventory of the caller with `list-my-inventory`.
4. Get the effects for all players with `list-effects`.

Each response gives the current data for one request.
The API does not give a history of events that the client did not receive.
