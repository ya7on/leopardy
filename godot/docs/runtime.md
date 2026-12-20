# Runtime

Open `godot/project.godot` in Godot 4.8 and press F5. The main scene keeps
the sign-in form hidden while restoring a saved session. A successful restore
opens the games screen directly. If there is no saved token or restoration
fails, the form appears over a slowly drifting blue leopard print.
Click the sign-in button or press Enter in either
field to submit the credentials to Supabase Auth. The form ignores repeated
submissions while waiting and clears the password after each attempt.
Successful sign-in opens the games screen. On short screens the form scrolls
vertically and follows keyboard focus. Status messages appear below the button.

**Remember me** is off by default. Checking it saves only the refresh token
in plain text in `user://auth.token`. On startup or browser reload the client
exchanges that token for a new session and replaces the saved token. The active
session stays in memory. There is no background refresh or sign-out button.

A rejected token is removed.
A network failure leaves it available for the next launch. Signing in
successfully with the box unchecked removes any previously saved token.

## Local sign-in

Run `make start` from the repository root to provision the
[local account](../../docs/telegram-access.md#local-sign-in).
F5 and debug exports use the local Supabase URL and publishable key from
the `.debug` overrides in `project.godot`. The client requires HTTPS by
default. Debug builds set `supabase/allow_http` to `true` for local HTTP
development. Release exports use the production Supabase URL and publishable
key over HTTPS. Use debug builds for local sign-in tests. Run local and
production Web builds on separate origins so they do not share a saved token.

Project settings can be read from exported builds. Never put a secret or
service role key there.

Try an incorrect password, then retry with the local account's password.
The form should show a credentials error and then give way to **My games**.
The screen calls `list-games` once and lists game names in server order.
The panel grows to fit short lists. Longer lists scroll under a fixed title,
and keyboard focus keeps the selected card in view.
The local account should see **Тестовая игра**. Games without a name appear
as **Untitled**. The screen shows a message while loading, when the list
is empty or when the request fails.

Selecting a card calls `get-board` with the game's `boardId`. The cards
give way to a loading message. If the request fails, the cards reappear
with an error and focus returns to the selected card for retry.
On success, `game_selected` sends
the game and board data to `Main`, which opens the 3D field.

## Realtime

Opening the field starts one WebSocket connection. Sign-in and the games
list leave it closed. The console shows a confirmation for each private
subscription and logs the topic, name and JSON payload of each
[Broadcast event](../../docs/games.md#private-broadcasts).

- `game:<gameId>` receives `player.updated` for each participant and
  `game.updated` when the game ends.
- `user:<userId>` receives `player-private.updated` and `inventory.added`
  across all games for the signed-in user.

Each confirmed game subscription triggers `get-game` to check for a finish
and `list-players` to refresh the roster. The initial roster
places the pawns immediately. If Realtime is unavailable at first, the field
opens without pawns. After a reconnect the list restores current positions
without replaying missed moves. If a player update arrives during the request,
the client applies the update, discards the pending response and fetches
a fresh list. A failed request logs a warning and leaves existing data intact.

Realtime sends a heartbeat every 25 seconds.
After a disconnect or missed reply, it retries every 5 seconds and rejoins
both topics. Events missed while offline are not replayed. If the access token
expires or the server rejects a subscription, the client logs a warning and
stops retrying. Restart the app to restore the session or sign in again.

## Game field

The white road winds through grassy hills, trees, rocks and wildflowers.
Gusts move across the meadow. Grass and flower stems bend faster than the
treetops. The road and tiles stay still in the wind.
At position zero, pawns start on a white square platform with rounded
corners. It is 1.7 times as wide as a round tile and shares the road's color.
If the board defines a tile at zero, its tooltip still describes that tile.
The other tiles are round with white rims.
Bonus tiles are teal, penalties are coral and gifts are yellow. The finish
has a 4×4 graphite and ivory checkerboard and its own tooltip. It sits one
position beyond the highest tile returned by `get-board`. The last regular
tile keeps its color, effect and tooltip.

The gold coin stack in the upper left shows the signed-in player's balance
for this game. It appears once `get-my-player` identifies the player and
their public state is available. The first amount appears immediately.
Later changes count up or down from the visible number. The initial load
and reconnect sync only update the counter. Other players' balances and
repeated values do not trigger a popup.

Hovering over the coin counter, die or pouch shows **Coins**, **Roll the die**
or **Inventory** beside the pointer. These labels follow the pointer, take
priority over the board underneath and disappear while a popup is open.
The die still shows its label during the countdown.

### Daily roll

The upper-right die stays hidden until the game starts and the client has
the game status, local player and last roll time. The first player to reach
the finish ends the game. The winner's response and the `game.updated` event
hide the die and countdown without interrupting the winning animation.
Rejoining the game channel also picks up a finish missed while offline.

The white die is enabled when the player has never rolled or last rolled
before today in UTC. After a roll, it turns dark gray and shows a countdown
to midnight UTC on its left in `HH:MM:SS` format. The countdown uses the
device clock and catches up after a pause. At midnight the timer disappears
and the die turns white again. On narrow screens both counters scale together.

Each confirmed user subscription refreshes `lastRollAt` via `get-my-player`.
A `player-private.updated` broadcast from another device updates the die for
the same game. An older response cannot overwrite a newer roll.

Pressing the die sends one `daily-roll` request and blocks further presses
and board tooltips. A white die rolls counterclockwise over its edges on a
soft green gradient. It circles until the response arrives, then spirals
to the center. The roll lasts at least two seconds. Each of 1, 2 and 3
appears twice on the six faces. For a larger result, a hidden face takes
the new value before landing. Values through 6 use pips and larger values
use digits.

The top face shows the full `value` even when the move stops at the finish.
After 700 ms the table and die fade together for 300 ms. The local pawn
then walks to the confirmed `position`. Early updates and reconnects leave
it at its starting point during the roll. Other pawns move independently.
A late event for the same destination does not restart the walk.
Coin changes and item popups wait for arrival.

If the request fails or the response is invalid, a red error popup replaces
the roll. The client refreshes the game, private player and roster immediately
because the server may have committed the move. It never retries the roll
automatically. **Got it** only closes the popup.

### Inventory

The pouch icon below the die scales with it and stays enabled during
the countdown.
Hiding the die also closes the inventory. While the inventory
is open, rolls and board tooltips are blocked and rewards wait in the queue.

Each opening calls [list-my-inventory](../../docs/games.md#list-my-inventory)
for the selected game. The scrollable grid shows one cell per copy, oldest
first. It uses the same item catalog as rewards and renders each model once
for all copies of that kind. An empty inventory shows a message. A failed
load offers **Try again**. Closing and reopening the inventory discards
any late response from the previous opening.

Selecting a cell opens **Use item?** with a preview. **No** returns to the
selected cell. **Yes** passes that copy's ID to the local `use_item`
placeholder and closes both windows. It sends no request, consumes no item
and applies no effect. **Close** returns to the board without selecting a copy.

### Rewards

After sync, a local balance change in `player.updated` shows a centered
**Coins** popup. A gold coin with a raised dollar sign on each side floats
above the signed difference. It turns once every three seconds around its
vertical axis while the amount stays still.
If the pawn is walking, the popup and counter animation wait for it to
arrive. The board dims and tooltips stay hidden until the player presses
**Great!** for a gain or **Got it** for a loss. The button only dismisses
the popup.

An `inventory.added` event for the local player in this game shows **New item**
with a spinning **Banana** or **Magnet** and its name. The client loads
`list-items` when the private user channel joins and caches the mapping from
item IDs to kinds. Each inventory copy ID triggers at most one popup per
game session. Loading the catalog alone does not trigger a popup.

Items and coin changes share one queue. An item waits 250 ms for a possible
move on the game channel, then waits for the pawn to stop. If the move arrives
later, the popup may already be visible. Purchases can produce both a coin
deduction and an item popup.

Coin changes each have their own counter target. A reconnect
preserves the open popup and pending changes. The refreshed balance follows
them without a popup for missed transactions.

### Pawns and camera

Each player ID consistently selects one of 64 colors and one of five pawn
shapes (classic, chess knight, steam locomotive, star or tower).
The client uses the low six bits of the ID's `String.hash()` for the color.
It shifts the hash right by six bits and takes the remainder modulo five
for the shape. Different IDs can share the same appearance.

A single pawn stands in the center of its tile.
Players sharing a tile form a circle at full size, which can extend beyond
the rim. A `player.updated` event with a changed position moves that pawn
along the road and rearranges both groups. The pawn keeps its silhouette
facing the camera, leans in the direction of travel and rocks with each step.
It stands upright on arrival and when shifting within a tile. A balance change alone
leaves the pawns in place. A player whose position has no matching tile stays
in the roster without a visible pawn.

Hover over any pawn to see **Player**. Move the pointer onto the exposed
part of its tile to see the tile name and what happens when a pawn lands
there. The tooltip follows the pointer, switches sides near the window
edges and disappears over the scenery or outside the window. The game
checks which object is under the pointer even when only the camera moves.

Tiles follow ascending position order. Their centers are equally spaced
along the full length of the curve, even when position numbers have gaps.
The local board has ten tiles plus the start and finish. The orthographic camera
looks down at about 45 degrees and sways gently over an 18-second cycle,
keeping the center of the board in place. Warm light and subtle glow
highlight the board. Soft cloud shadows drift across the meadow, road
and pieces. Depth fog softens the far edge. The 3D view uses 4× MSAA
to smooth the tile rims and road edges.

## Localization

Godot uses the system locale to select Russian or English. Other languages
fall back to English. To preview Russian, run `godot --path godot --language ru`
from the repository root.

Edit `translations/translations.csv` and let Godot reimport it. Commit the
generated `.translation` files with the CSV so the first launch can load them.

## Local Web preview

Install the matching Godot Web export templates. From the repository root,
run the following commands.

```sh
mkdir -p godot/build/web
godot --headless --path godot --import
godot --headless --path godot --export-debug HTML5
python3 -m http.server 5173 --bind 127.0.0.1 --directory godot/build/web
```

Open [the local preview](http://127.0.0.1:5173/). Rebuild the Web export
after changing the Supabase settings.

## GitHub Pages

On each push to `main`, the [Pages workflow](../../.github/workflows/pages.yml)
builds the HTML5 release and publishes it to
[GitHub Pages](https://ya7on.github.io/leopardy/) through the `game` environment.
It runs independently of CI.
