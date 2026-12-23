# Game rules

The first player at the finish wins. The die value can be equal to or more than the distance to the finish.
Each account can have only one player in each game.
Each player starts at position 0 with no coins.

The game starts at `startsAt`. From that time, the game is active while `finishedAt` is `null`.

## Turns and movement

Only the current player can roll the die. In the [response from `list-players`](api.md), the index of this player is
`turnNumber % players.length`. The initial value of `turnNumber` is zero.
The server adds one to this value for each roll that succeeds. This includes the last roll of the game.
In a game with one player, that player has all the turns.

The [server](../../supabase/functions/roll-dice/index.ts) moves the player forward by 1, 2 or 3 positions.
Only the position at the end of the move has an effect.

| Position after the move | Effect |
| --- | --- |
| `bonus` | The player gets 5 coins. |
| `penalty` | The player loses a maximum of 5 coins. The balance cannot go below zero. |
| `gift` | If one or more items are available as gifts, the player gets one random item. The balance stays the same. |
| Gap between tiles | The turn ends without a tile effect. |
| Finish | The player stops at the finish. The server sets `finishedAt`. The game stops for all players. |

The finish is one step after the highest tile position.
The API can return an empty board. Players cannot roll the die on an empty board.

For example, a player starts a turn at position 9 on the [default board](../../supabase/seeds/boards.sql).
With a roll of 1, the player gets the bonus at position 10.
With a roll of 2 or 3, the player stops at position 11 and wins.
For a roll of 3, the response gives 3, although the player moves only 2 positions. The game keeps no history of rolls.

## Purchases and gifts

In an active game, each player can [buy an item](../../supabase/functions/buy-item/index.ts).
The player can also do this during the turn of a different player. A purchase does not use a turn.
The player must have sufficient coins for the catalog price.
A price of `0` makes the item free of charge. A price of `null` prevents a purchase.

The [gift selection](../../supabase/functions/_shared/repo/items.ts) ignores the price.
An item with a null `drop_weight` cannot be a gift.
For each other item, the probability is its positive weight divided by the sum of all positive weights.
The table `public.items` contains the weights. The response from `list-items` does not include them.

In the [initial catalog](../../supabase/seeds/items.sql), a banana costs 5 coins.
A player cannot buy a magnet. Each item has a weight of 2.
Thus, each item has a probability of 50% on a gift tile.

Each purchase or gift adds one copy to the inventory of the player in that game.
Each copy has its own `id`. All copies of the same catalog item have the same `itemId`.
The API has no operation to use an item.

A second request can buy one more copy or use one more turn.
If you do not receive a response, examine the current state before you send the request again.
