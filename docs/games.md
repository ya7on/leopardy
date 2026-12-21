# Game data, purchases and dice rolls

The [games migration](../supabase/migrations/20261217000000_games.sql) creates
`public.boards`, `public.tiles`, `public.items`, `public.games`, `public.players`,
`public.inventory`, `public.game_events`, `public.item_events`, `public.dice_rolls`,
`public.player_movements` and `public.coin_transactions`.
All these tables have row level security enabled. The `anon` and `authenticated`
roles have no direct access to them.

## Boards and tiles

Each board requires a `name`. Games and tiles must reference an existing board
through `board_id`. Multiple games can share a board. A board cannot be deleted
while a game or tile references it. Boards and tiles use generated UUIDs.

Each tile has an integer `position` unique within its board. Negative positions
are allowed. The required `kind` uses the `public.tile_kind` enum with values
`bonus`, `penalty`, and `gift`.

Each execution of the local [board seed](../supabase/seeds/boards.sql) creates
a new `Default board` with a generated UUID. Position 0 stays empty for the
start. Positions 1 through 9 repeat `bonus`, `penalty`, and `gift` three times.
Position 10 is a `bonus` tile.

## Item catalog, inventory and item events

Each row in `public.items` has a generated UUID and a unique, required `kind`.
The `public.item_kind` enum accepts `banana` and `magnet`.

Shop availability and random drops are independent. Both settings can be `NULL`.

- `price` is a nonnegative integer in coins. Zero means free, and `NULL`
  means the item is unavailable in the shop.
- `drop_weight` is a positive integer that sets the item's relative weight
  among eligible items. A `NULL` weight excludes the item from random drops.

The local [item seed](../supabase/seeds/items.sql) sets the banana price to
5 coins and leaves the magnet unavailable in the shop. Both have weight 2,
so each has a 50% chance on a gift tile with the seeded catalog.
Rerunning the seed preserves existing catalog entries.

Both `public.inventory` and `public.item_events` require a `player_id`
referencing `public.players(id)` and an `item_id` referencing `public.items(id)`.

Each inventory row represents one copy of an item. Its generated UUID primary
key (`id`) distinguishes copies of the same kind owned by the same player.

Each `public.item_events` row has a generated UUID primary key (`id`).
Multiple item events can reference the same game event through `event_id`.
The required `kind` column records the operation using the
`public.item_event_kind` enum, which currently accepts only `add`.
Recording an event leaves the inventory unchanged.

## Games

PostgreSQL generates a UUID when the caller omits `id`. The display name
(`name`) is optional. Use `NULL` for an unnamed game. Names can repeat.
Leave name validation to the Edge Functions that create or edit games.

Supply `starts_at` as an instant in the past, present or future. Both timestamps
use `TIMESTAMPTZ`. Include a UTC offset or `Z` when passing timestamps as text.

A game starts as soon as its start time arrives. To find games in progress, use

```sql
SELECT id, board_id, name, starts_at
FROM public.games
WHERE starts_at <= NOW() AND finished_at IS NULL;
```

Leave `finished_at` empty until the game ends. The first player to reach or
cross the finish ends the game for everyone. `roll-dice` records the finish
time in `finished_at` and broadcasts `game.updated` to the game channel.

`games.turn_number` starts at zero and counts completed turns across all
players in the game. Each successful roll adds one, including the winning
roll. The API exposes this counter as `turnNumber`.

## Players

`public.players` stores one row per game and Auth user. Each row has a
generated UUID. A unique constraint on `(game_id, user_id)` prevents a user
from joining the same game twice. A user starts each game on cell zero
with zero coins.

`position` is the current cell on a linear board, counting from zero.
The database enforces a nonnegative position and coin balance.
Foreign keys prevent deletion of a game or Auth user while any player row
references it.

## List games

Call the [list-games Edge Function](../supabase/functions/list-games/index.ts)
with a signed-in session and the [`game.play`](telegram-access.md#game-permissions)
permission. The default POST request needs no body.

```js
const { data, error } = await client.functions.invoke('list-games')
if (error) throw error
const { games } = data
```

The response has the shape `{ games: Game[] }`. It includes upcoming, active and
finished games where the caller is a player. A caller with no games receives
`{ "games": [] }`.
The [query](../supabase/functions/_shared/repo/games.ts) filters by the verified
user ID and orders games by `startsAt` descending, then by `id` ascending.

The shared [`Game` DTO](../supabase/functions/_shared/dto.ts) contains
`id`, `boardId`, `name`, `turnNumber`, `startsAt` and `finishedAt`.
Timestamps are ISO 8601 strings in UTC. An unnamed game has a `null` name,
and `finishedAt` is `null` until the game ends.

## Get game

Call the [get-game Edge Function](../supabase/functions/get-game/index.ts)
with a signed-in session, the [`game.play`](telegram-access.md#game-permissions)
permission and the game's UUID.

```js
const { data, error } = await client.functions.invoke('get-game', {
  body: { gameId },
})
if (error) throw error
const { game } = data
```

The response contains one `game` in the same format as [list-games](#list-games).
Players can read their upcoming, active and finished games. The handler first
calls [`players.isParticipant`](../supabase/functions/_shared/repo/players.ts)
to check for a player row matching the game ID and the verified user ID.
It then calls [`games.get`](../supabase/functions/_shared/repo/games.ts)
with the game ID alone. A missing game and a game the caller has not joined
both return HTTP 404. A missing or invalid `gameId` returns HTTP 400.

## Get board

Call the [get-board Edge Function](../supabase/functions/get-board/index.ts)
with a signed-in session, the [`game.play`](telegram-access.md#game-permissions)
permission and a board UUID. The caller can read any board, even if they
have not joined a game that uses it.

```js
const { data, error } = await client.functions.invoke('get-board', {
  body: { boardId },
})
if (error) throw error
const { board, tiles } = data
```

The response has the shape `{ board: Board, tiles: Tile[] }`.
The [`Board` DTO](../supabase/functions/_shared/dto.ts) contains `id` and `name`.
Each `Tile` contains `id`, `position` and `kind`. Tiles belong to the requested
board and appear in ascending order by position. An empty board returns
`tiles: []`.

A missing or invalid `boardId` returns HTTP 400. An unknown board returns HTTP 404.

## List items

Call the [list-items Edge Function](../supabase/functions/list-items/index.ts)
with a signed-in session and the [`game.play`](telegram-access.md#game-permissions)
permission. All games share the catalog, so the default POST request needs
no body and the caller does not need to have joined a game.

```js
const { data, error } = await client.functions.invoke('list-items')
if (error) throw error
const { items } = data
```

The response has the shape `{ items: Item[] }`. It includes every catalog
entry in ascending `kind` order, even if the item cannot be bought or drawn
as a gift. An empty catalog returns `{ "items": [] }`.

Each [`Item`](../supabase/functions/_shared/dto.ts) contains only `id`, `kind`
and `price`. Match `id` to `InventoryItem.itemId` to look up a copy's details.
A price of `0` means the item is free. A `null` price means it is unavailable
in the shop.

## List players

Call the [list-players Edge Function](../supabase/functions/list-players/index.ts)
with a signed-in session, the [`game.play`](telegram-access.md#game-permissions)
permission and the UUID of a game the caller has joined.

```js
const { data, error } = await client.functions.invoke('list-players', {
  body: { gameId },
})
if (error) throw error
const { players } = data
```

The response has the shape `{ players: Player[] }`. It includes all players in
the requested game, ordered by join time and then by player ID, both ascending.
Each [`Player`](../supabase/functions/_shared/dto.ts) contains only `id`,
`position` and `coins`. The ID identifies the player within that game.

A missing or invalid `gameId` returns HTTP 400. A missing game and a game
the caller has not joined both return HTTP 404.

## Get my player

Call the [get-my-player Edge Function](../supabase/functions/get-my-player/index.ts)
with a signed-in session, the [`game.play`](telegram-access.md#game-permissions)
permission and the UUID of a game the caller has joined.

```js
const { data, error } = await client.functions.invoke('get-my-player', {
  body: { gameId },
})
if (error) throw error
playerPrivateStore.upsert(data)
```

The response is a [PlayerPrivate](../supabase/functions/_shared/dto.ts) with
`gameId`, `playerId` and `lastRollAt`. Use `gameId` as the key in the local store.
Match `playerId` to `players[].id` from [list-players](#list-players) to find
the caller's position and coins. `lastRollAt` is `null` before the first roll
in this game. Otherwise it is the latest `player_movements.created_at` as an
ISO 8601 string in UTC.

The handler first [gets the player](../supabase/functions/_shared/repo/players.ts)
by game ID and verified user ID. It then uses the player's ID to
[find the latest movement](../supabase/functions/_shared/repo/player-movements.ts).
A missing or invalid `gameId` returns HTTP 400.
A missing game and a game the caller has not joined both return HTTP 404.

## List my inventory

Call the [list-my-inventory Edge Function](../supabase/functions/list-my-inventory/index.ts)
with a signed-in session, the [`game.play`](telegram-access.md#game-permissions)
permission and the UUID of a game the caller has joined.

```js
const { data, error } = await client.functions.invoke('list-my-inventory', {
  body: { gameId },
})
if (error) throw error
const { inventory } = data
```

The response has the shape `{ inventory: InventoryItem[] }`. Each
[`InventoryItem`](../supabase/functions/_shared/dto.ts) represents one copy.
Its `id` identifies the copy, `playerId` identifies the caller's player in
this game, and `itemId` matches an entry in [list-items](#list-items).
`createdAt` is the time the copy entered the inventory, expressed as an
ISO 8601 string in UTC. Copies appear oldest first, with ties ordered by
ascending `id`. An empty inventory returns `{ "inventory": [] }`.

Players can read their inventory in upcoming, active and finished games.
The handler resolves the player from `gameId` and the verified user ID.
A missing or invalid `gameId` returns HTTP 400. A missing game and a game
the caller has not joined both return HTTP 404.

## Row timestamps

All these tables default `created_at` to `CLOCK_TIMESTAMP()`. The same default
applies to `updated_at` on `boards`, `tiles`, `items`, `games` and `players`. PostgreSQL
reads the clock for each value, so timestamps can differ within one transaction.
Game events can share a timestamp. Use `ORDER BY created_at, id` on `game_events`
for a stable sort.
`games.created_at` records when the game was created, independently of
`starts_at`. `players.created_at` records when the user joined that game.

Set `updated_at` explicitly in each update. No trigger changes it automatically.

```sql
UPDATE public.players
SET position = $1, coins = $2, updated_at = CLOCK_TIMESTAMP()
WHERE game_id = $3 AND user_id = $4;
```

## Game events, dice rolls and movements

Each `public.game_events` row belongs to a game through `game_id`.

Each row in `public.dice_rolls` stores the inclusive integer bounds `min` and
`max` alongside the result `value`. The repository generates the result with
PostgreSQL 17's `RANDOM(min, max)` during the insert. The table enforces
`value BETWEEN min AND max` for all writes.

Each `public.player_movements` row requires a `player_id`, a `dice_roll_id`
and an `event_id` referencing `public.game_events`. All three tables generate
UUIDs.

Players can move repeatedly on the same day, following the
[turn order](#roll-dice).

```sql
SELECT m.id, m.event_id, m.created_at, r.min, r.max, r.value
FROM public.player_movements AS m
JOIN public.dice_rolls AS r ON r.id = m.dice_roll_id
WHERE m.player_id = $1
ORDER BY m.created_at DESC;
```

## Coin transactions

Each `public.coin_transactions` row links a player (`player_id`) to a game
event (`event_id`). The required integer `amount` records a credit (positive),
a debit (negative) or no change (zero). One event can have multiple transactions.

Inserting a transaction leaves `players.coins` unchanged. When changing a
balance, update the player and insert the transaction in one database transaction.

## Buy item

Call the [buy-item Edge Function](../supabase/functions/buy-item/index.ts)
with a signed-in session, the game UUID and the item's UUID from
[list-items](#list-items).

```js
const { data, error } = await client.functions.invoke('buy-item', {
  body: { gameId, itemId },
})
if (error) throw error
const { player, item } = data
```

The response contains the updated [Player](#list-players) and one new
[`InventoryItem`](../supabase/functions/_shared/dto.ts). Each successful
request buys a separate copy, even when retrying after a lost response.

Inside one transaction, [`players.getByUserIdForUpdate`](../supabase/functions/_shared/repo/players.ts)
locks the caller's player row by game ID and verified user ID with
`SELECT ... FOR UPDATE`. Concurrent purchases for this player wait for the
lock before checking the balance. The handler checks that the game is active
and reads the price from the catalog. A `NULL` price disables purchases.

The handler deducts the price, adds a copy to `inventory` and records both
the signed amount in `coin_transactions` and an `add` in `item_events` under
one game event. A free item records a zero amount. The game receives
`player.updated` and only the buyer receives `inventory.added`.
A rollback discards all changes and both [broadcasts](#private-broadcasts).

| HTTP status | Meaning |
| --- | --- |
| 400 | Use POST with valid UUIDs for both fields. |
| 401 | Sign in first. |
| 403 | The caller lacks `game.play`, the game is inactive, the item is unavailable or the balance is too low. |
| 404 | The game, caller's player or catalog item does not exist. |

## Roll dice

Call the [roll-dice Edge Function](../supabase/functions/roll-dice/index.ts)
with the game UUID and a signed-in session.

```js
const { data, error } = await client.functions.invoke('roll-dice', {
  body: { gameId },
})
if (error) throw error
// Example response for a player moving from cell 7 to cell 10
// { value: 3, position: 10 }
```

The caller needs [`game.play`](telegram-access.md#game-permissions)
and must be the current player in an active game.
Use the ordered array from [list-players](#list-players) and the game
from [get-game](#get-game) to identify the current player.

```js
const currentPlayer = players[game.turnNumber % players.length]
```

For players A and B, turns 0, 1 and 2 belong to A, B and A respectively.
A solo player can roll consecutively. Once `finishedAt` is set, there is
no next turn.

The server identifies the player from the verified
user ID and the requested game UUID. The Edge Function fixes the
movement range at 1 through 3 inclusive. Clients cannot override the bounds
or the result.

Each playable board needs at least one tile. The finish is one position past
the highest tile position on the game's board.
It has no tile effect. On the default board, landing on 10 still awards the
bonus. From position 9, rolling either 2 or 3 ends the game at 11. The response
and the saved roll keep the original die value.

Only the tile at the final position takes effect.

- `bonus` adds 5 coins.
- `penalty` deducts 5 coins or the remaining balance, whichever is smaller.
  A player with zero coins still completes the move and records a zero amount.
- `gift` awards one random item. Each eligible item's chance is its
  `drop_weight` divided by the sum of all eligible weights. Shop prices
  do not affect the draw. If no items are eligible, the move still completes
  without an inventory entry or item event.

Gift tiles and positions without a tile leave the balance unchanged and create
no coin transaction. The response contains only `value` and `position`.

After authentication, [withMethod](../supabase/functions/_shared/middlewares/with-method.ts)
requires POST. [withPermission](../supabase/functions/_shared/middlewares/with-permission.ts)
checks `game.play` in a single query before the handler reads the request body.
It passes the verified `userId` to the handler. Both call
[`getDatabase()`](telegram-access.md#access-the-database) directly and share the same pool.
The handler checks `gameId` with [isUuid](../supabase/functions/_shared/utils/uuid.ts)
and runs the following queries in one transaction. Each query lives with the model it
reads or updates.

1. [Lock the game](../supabase/functions/_shared/repo/games.ts) by ID with
   `FOR NO KEY UPDATE`. Concurrent rolls in the same game wait for this
   transaction. Once a player finishes, the next roll sees `finished_at`
   and fails with HTTP 403 before creating a roll or event.
2. [Find the caller's player](../supabase/functions/_shared/repo/players.ts)
   by user ID and game ID. After confirming membership, the Edge Function
   compares `starts_at` with its current time and checks `finished_at`.
   It loads players in ascending `created_at, id` order and checks the
   caller against the current player. A waiting request uses the turn
   number in effect when it acquires the lock.
3. [Roll the die](../supabase/functions/_shared/repo/dice-rolls.ts)
   and save the bounds and result.
4. [Create an event](../supabase/functions/_shared/repo/game-events.ts)
   using the game ID from the caller's player row.
5. [Record a movement](../supabase/functions/_shared/repo/player-movements.ts)
   linking the player, roll and event.
6. [Load the last tile](../supabase/functions/_shared/repo/tiles.ts)
   and [move the player](../supabase/functions/_shared/repo/players.ts)
   by the rolled value, stopping at the finish. The update checks both the
   player ID and the verified user ID. If ownership has changed, the
   transaction rolls back.
7. [Look up the tile](../supabase/functions/_shared/repo/tiles.ts) on the game's
   board at the player's new position unless the player finished.
8. For a bonus or penalty, [update the player's balance](../supabase/functions/_shared/repo/players.ts)
   and [record the signed amount](../supabase/functions/_shared/repo/coin-transactions.ts)
   with the same player and event IDs as the movement.
9. For a gift, [draw an item](../supabase/functions/_shared/repo/items.ts).
   PostgreSQL draws one integer from 1 through the total weight and selects
   the first cumulative weight that reaches it. `findRandomDrop` returns
   the full `ItemRow` or `null` if no items qualify. If an item is selected,
   [add a copy to the player's inventory](../supabase/functions/_shared/repo/inventory.ts)
   and [record an `add` event](../supabase/functions/_shared/repo/item-events.ts)
   with the same player and game event IDs as the movement. Send
   `inventory.added` to the caller's private user topic for the new copy.
10. [Send a private broadcast](../supabase/functions/_shared/repo/realtime.ts)
    with the final player state.
11. Send `player-private.updated` to the caller's private user topic with the
    game ID and the timestamp from the movement recorded in step 5.
12. Increment the turn number and set `finished_at` on a winning roll.
    [Save the game](../supabase/functions/_shared/repo/games.ts) with the
    original board, name and start time. The update refreshes `updated_at`.
    Send one `game.updated` broadcast with the saved game.

[`getDatabase().transaction`](../supabase/functions/_shared/db.ts) checks out one
`pg.PoolClient` from a shared `pg.Pool` using `SUPABASE_DB_URL` for all queries. Deno uses
`@types/pg` to check the driver API. The connection uses the server role,
so every operation must stay scoped to the verified caller. When the callback returns,
the helper commits and returns the value. If the callback throws, the helper
rolls back and rethrows the original exception. The roll, movement, event
and turn counter change together or all stay unchanged.

`games.getForUpdate`, `players.getByUserId` and `tiles.getLastByBoardId` throw
`NotFoundError` for a missing row. The handler throws `ForbiddenError` for an
inactive game or a roll out of turn. After rollback,
[withErrors](../supabase/functions/_shared/middlewares/with-errors.ts)
maps these errors to the responses below.

Each single-row `INSERT ... RETURNING *` returns the created row or throws.
If a position or balance update matches no player, the
repository throws `InternalServerError`. In either failure case the
transaction rolls back, the server logs the original exception and the client
receives a generic HTTP 500.

| HTTP status | Code | Meaning |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Use POST with a UUID in `gameId`. |
| 401 | `UNAUTHORIZED` or an Auth error | Sign in first. |
| 403 | `FORBIDDEN` | The caller lacks `game.play`, the game is inactive or it is another player's turn. |
| 404 | `NOT_FOUND` | The game does not exist, the caller has no player in it, or the board has no tiles. |
| 500 | `INTERNAL_ERROR` | The operation failed. |
| 503 | `SERVICE_UNAVAILABLE` | The database connection pool is unavailable. |

## Private broadcasts

Both [senders](../supabase/functions/_shared/repo/realtime.ts) accept the same
[BroadcastEvent](../supabase/functions/_shared/events.ts) type. Choose the audience at the call site and
include only fields that everyone in that audience may read.

| Sender | Private topic | Who can subscribe |
| --- | --- | --- |
| `sendGame(tx, { gameId, ...message })` | `game:<gameId>` | Participants with `game.play` |
| `sendUser(tx, { userId, ...message })` | `user:<userId>` | The signed-in owner, even without `game.play` |

Use the recipient's verified Auth user ID or one obtained from a scoped
database query for `sendUser`. The [Realtime policies](../supabase/migrations/20261219000000_realtime.sql)
allow clients to receive broadcasts only. Clients cannot publish on either private topic.

`roll-dice` sends `player.updated` and `game.updated` to the game topic
on every successful roll. Subscribe with
the signed-in client.

```js
const channel = client.channel(`game:${gameId}`, { config: { private: true } })
  .on('broadcast', { event: 'player.updated' }, ({ payload }) => {
    playersStore.upsert(payload.player)
  })
  .on('broadcast', { event: 'game.updated' }, ({ payload }) => {
    gamesStore.upsert(payload.game)
  })
  .subscribe()
```

The `payload.player` field contains the updated `Player` from [list-players](#list-players).
Use `payload.player.id` to replace the player's `position` and `coins` in the local store.
Realtime may add a separate message ID at `payload.id`.
Only the HTTP response includes the die result (`value`).
The broadcast omits the user's Auth ID and any gift details.

The `game.updated` payload matches the [get-game](#get-game) response.
Its `game` contains the updated `turnNumber`. On the winning roll the
same event includes the finish time in `finishedAt`.

Every successful roll sends `player-private.updated` to the caller's private
user topic. The same user can play several games, so use `payload.playerPrivate.gameId`
to update the right game. The [PlayerPrivate](../supabase/functions/_shared/dto.ts)
in `payload.playerPrivate` matches the [get-my-player](#get-my-player) response.
Its `lastRollAt` comes from the saved movement and keeps the latest roll
time in sync across tabs and devices.

When a gift adds an item to the inventory, `roll-dice` also sends
`inventory.added` to the recipient's private user topic. A gift tile with
no eligible items produces no inventory broadcast.

```js
const userChannel = client.channel(`user:${userId}`, { config: { private: true } })
  .on('broadcast', { event: 'player-private.updated' }, ({ payload }) => {
    playerPrivateStore.upsert(payload.playerPrivate)
  })
  .on('broadcast', { event: 'inventory.added' }, ({ payload }) => {
    inventoryStore.upsert(payload.item)
  })
  .subscribe()
```

`payload.item` matches an entry in [list-my-inventory](#list-my-inventory),
including the copy's `createdAt` timestamp. Use `playerId` to match the
event to the caller's player in a game. Key the store by `id` so separate
copies of the same catalog item remain distinct.

`roll-dice` sends all broadcasts inside the movement transaction.
A rollback discards all messages. Broadcast delivery is best effort, so
refresh the players and call `get-game`, `get-my-player` and `list-my-inventory` after
subscribing or reconnecting.
Remove the game channel
with `await client.removeChannel(channel)` when leaving the game and the
user channel with `await client.removeChannel(userChannel)` at sign-out.
