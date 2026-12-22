# Game rules

The first player to reach or cross the finish wins. Each account can have
one player per game. Players start at position 0 with no coins. A game is
active once `startsAt` arrives and while `finishedAt` is `null`.

## Turns and movement

Only the current player can roll. In the [`list-players` response](api.md),
the current player is at index `turnNumber % players.length`.
The counter starts at zero and increases by one for every successful roll,
including the winning roll. A solo player can take consecutive turns.

The [server](../../supabase/functions/roll-dice/index.ts) rolls 1, 2 or 3
and moves the player forward. Only the landing position takes effect.

| Landing position | Effect |
| --- | --- |
| `bonus` | Gain 5 coins. |
| `penalty` | Lose up to 5 coins. The balance cannot fall below zero. |
| `gift` | Receive one random item if any are eligible. Keep the same balance. |
| Gap between tiles | Complete the turn without an effect. |
| Finish | Stop there, set `finishedAt` and end the game for everyone. |

The finish is one step beyond the highest tile position. The API can return
an empty board, but players cannot roll on it.

On the [default board](../../supabase/seeds/boards.sql),
rolling 1 from position 9 earns the bonus at 10. Rolling 2 or 3 stops at 11
and wins. The response keeps the original die value. The game stores no
roll history.

## Purchases and gifts

During an active game, any participant can [buy an item](../../supabase/functions/buy-item/index.ts)
even on another player's turn. A purchase costs the catalog price and
uses no turn. The buyer needs enough coins. A price of `0` means free
and `null` means unavailable.

The [gift draw](../../supabase/functions/_shared/repo/items.ts) ignores price.
Each eligible item's chance equals its positive `drop_weight` divided by the
total eligible weight. A null weight excludes the item. The weights live in
`public.items` and `list-items` omits them.

In the [seeded catalog](../../supabase/seeds/items.sql),
a banana costs 5 coins and a magnet is unavailable for purchase. Both have
weight 2, so each has a 50% chance on a gift tile.

Each purchase or gift adds a separate copy to that player's inventory in
that game. The copy has its own `id` and shares its `itemId` with other
copies of the same catalog item. The API has no action to use an item.
After a lost response, check the current state before retrying. A second
request can buy another copy or take another turn.
