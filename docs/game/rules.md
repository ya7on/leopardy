# Game rules

The first player at the finish wins. The die value can be equal to or more than the distance to the finish.
In a new game from [`create-game`](api.md), the game creator is the only player.
[`join-game`](api.md#edge-functions) can add a player with the correct join code only before the game starts.
Each account can have only one player in each game.
Each player starts at position 0 with no coins.

Before the start of the game, `startedAt` is `null`.
Only the game creator can [start the game](api.md#edge-functions).
The game must have two or more players. The creator must be one of them.

When the game starts, `startedAt` gives the start time.
The game cannot start again.
The game is active when `startedAt` is not `null` and `finishedAt` is `null`.

## Turns and movement

The game starts with round 1.
Only the player with the ID in `state.playerId` can roll the die when `state.type` is `player_turn`.
If the player does not win, the next player in the [response from `list-players`](api.md) gets the turn.
After the last player, the player at index 0 starts the next round.
This rule also applies to a game with one player.

In an active game, only the game creator can use [`skip-turn`](api.md#edge-functions) to end the current turn without a roll.
The same rules for the next player and round apply to a skip. All players keep their positions, coins and inventory.

The [server](../../supabase/functions/roll-dice/index.ts) gives a die value of 1 thru 6.
With the [`cursed_dice` effect](#dice-effects), the die value is 1 thru 3.
With the [`golden_dice` effect](#dice-effects), the die value is 4 thru 6.

The server adds the die value to the position of the player.
If the result is more than the finish position, the player stops at the finish.
The response keeps the die value.
Only the tile at the position from the die roll has an effect.

| Position from the die roll | Effect |
| --- | --- |
| `bonus` | The player gets 5 coins. |
| `penalty` | The server subtracts 5 coins. If the result is less than 0, the server sets the balance to 0. |
| `gift` | If one or more items are available as gifts, the player gets one random item. The balance stays the same. |
| `curse` | Each player in the game gets the [`cursed_dice` effect](#dice-effects) for their next turn. The current die value stays the same. |
| `portal` | The server moves the player to position `destination + 1`. This move causes no other tile effect. |
| Finish | The player stops at the finish. The server sets `finishedAt`. The game stops for all players. |

Each position between the start and the finish has one tile.
The tile at position `n` is at index `n - 1` in `board.tiles`.
The finish position is the number of tiles plus one. The number of points on the curve has no effect on this position.

Each tile can be the [destination](api.md#edge-functions) of a portal.
The destination can be the same portal or a different portal.
The start and the finish have no tiles.

For example, on the [default board](../../supabase/seeds/boards.sql), the portal at position 2 moves the player to position 7 without a bonus.
On the next turn, the player starts at position 7.
With a roll of 6, the portal at position 13 moves the player to position 8 without a bonus.

The default board has 50 tiles. The finish is at position 51.
For example, a player starts a turn at position 47.
With a roll of 3, the player gets the bonus at position 50.
With a roll of 4 thru 6, the player stops at position 51 and wins.
For a roll of 6, the response gives 6, although the player moves only 4 positions.

## Purchases and gifts

In an active game, only the current player can [buy an item](../../supabase/functions/buy-item/index.ts).
The player keeps the turn after a purchase and can buy more items during the same turn.
The player must have sufficient coins for the catalog price.
If the price is `0`, the purchase does not change the balance. A price of `null` prevents a purchase.

The [gift selection](../../supabase/functions/_shared/repo/items.ts) ignores the price.
An item with a null `drop_weight` cannot be a gift.
For each other item, the probability is its positive weight divided by the sum of all positive weights.
The table `public.items` contains the weights. The response from `list-items` does not include them.

The sum of the weights in the [initial catalog](../../supabase/seeds/items.sql) is 91.

| Item | Price in coins | Weight | Probability on a gift tile |
| --- | --- | --- | --- |
| `cursed_dice` | 5 | 20 | 20/91 |
| `magnet` | `null` | 20 | 20/91 |
| `penalty` | 3 | 20 | 20/91 |
| `birthday` | `null` | 10 | 10/91 |
| `redistribution` | `null` | 1 | 1/91 |
| `golden_dice` | 5 | 20 | 20/91 |

Each purchase or gift adds one copy to the inventory of the player in the same game.
Each copy has a different `id`. All copies of the same catalog item have the same `itemId`.

In an active game, only the current player can [use an item](../../supabase/functions/use-item/index.ts).
The server removes the selected copy from the inventory of this player in this game.
The current player keeps the turn. All players keep their positions.

For `magnet` and `penalty`, the current player must select a different player in the same game.
If the selected player has 5 coins or more, the server subtracts 5 coins from that balance.
If the selected player has less than 5 coins, the server subtracts all the coins.
If the selected player has no coins, the server removes the copy and all balances stay the same.

For `magnet`, the server adds the same number of coins to the balance of the current player.
For `penalty`, only the balance of the selected player can change.

### Birthday

When the current player uses `birthday`, each other player in the same game gives 3 coins to the current player.
If one of the other players has less than 3 coins, that player gives all the coins.
The total number of coins in the game stays the same.
If the current player is the only player or no other player has coins, the server still removes the copy.

For example, the current player has 2 coins and three other players have 5 coins each.
After the current player uses `birthday`, the current player has 11 coins and each other player has 2 coins.

### Redistribution

For `redistribution`, the server calculates the sum of all player balances in the game.
This sum includes the balance of the current player.
It divides the sum by the number of players and discards the remainder.
The integer quotient gives the new balance of each player.
If all balances are equal or the game has only one player, the server still removes the copy.

For example, three players have 2, 5 and 10 coins.
Each player gets a balance of 5 coins and the server discards 2 coins.
If the number of coins is less than the number of players, each balance becomes 0.

### Dice effects

For [`cursed_dice` and `golden_dice`](../../supabase/functions/use-item/index.ts), the [target](api.md#edge-functions) can be the current player or a different player in the same game.
For the current player, the effect changes the [die value](#turns-and-movement) on this turn.
For a different player, the effect changes the die value on the next turn of that player.

For each item, the server sets `remainingTurns` to 1.

The [`curse` tile](../../supabase/functions/roll-dice/index.ts) gives the `cursed_dice` effect to all players after the roll.
For the player on the tile, the effect changes the die value on their next turn.
This rule also applies to a game with one player.
The server sets `remainingTurns` to 2 for the current player because it subtracts 1 at the end of this turn.
For each other player, the server sets `remainingTurns` to 1.

Each player can have only one dice effect at a time.
If a player with `cursed_dice` gets `golden_dice`, the server first removes `cursed_dice` from that player.
If a player with `golden_dice` gets `cursed_dice` from an item or a tile, the server first removes `golden_dice`.
The previous effect does not start again.

If the player gets the same effect again, the server keeps the greater of the two values of `remainingTurns`.
Two copies of the same item for the same turn still affect only that turn.

If the game continues after a roll or skip, the [server](../../supabase/functions/_shared/ops/turns.ts) updates the effects of the player who had the turn.
At the end of that turn, the server subtracts 1 from `remainingTurns` for each effect of that player.
If the result is 0, the server [removes the effect](api.md#private-broadcasts).
The effects of other players stay the same.
If a player wins, all players keep their effects with the same values of `remainingTurns`.

For example, the turn sequence is A, B, C. Player B uses `cursed_dice` in round 2.

| Selected player | When the server removes the effect |
| --- | --- |
| A | At the end of the turn of A in round 3, because A already had a turn in round 2 |
| B | At the end of the current turn in round 2 |
| C | At the end of the turn of C in round 2 |

In a different example, B stops on a `curse` tile in round 2. C gets the effect for round 2.
A and B get the effect for round 3.

## Repeat requests

The game keeps no history of rolls. A second request can cause one more purchase or use one more turn.

If you do not receive a response, examine the current state before you send the request again.
