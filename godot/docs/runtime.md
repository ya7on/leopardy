# Runtime

Open `godot/project.godot` in Godot 4.8 and press F5. The main scene keeps
the sign-in form hidden while restoring a saved session. A successful restore
opens the games screen directly. If there is no saved token or restoration
fails, the form appears over a slowly drifting blue leopard print.
Click the sign-in button or press Enter in either
field to submit the credentials to Supabase Auth. The form ignores repeated
submissions while waiting and clears the password after each attempt.
Successful sign-in opens the games screen. On short screens the form scrolls
vertically and follows keyboard focus.

**Remember me** is off by default. Checking it saves only the refresh token
in plain text in `user://auth.token`. On startup or browser reload the client
exchanges that token for a new session and replaces the saved token. The active
session stays in memory. There is no background refresh or sign-out button.

A rejected token is removed.
A network failure leaves it available for the next launch. Signing in
successfully with the box unchecked removes any previously saved token.

## Loading and errors

The sign-in form, games list and game screen share the `UI` autoload.
Each call to `UI.show_loading()` starts a loading operation. A spinner covers
the current screen until every caller has called `UI.hide_loading()`. This
keeps the spinner visible when sign-in starts loading the games list.

Screens call `UI.show_error()` with a translation key. The first error opens
immediately. Dismissing it shows the next error in arrival order. After the last
error closes, focus returns to the previous control if it is still visible.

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
as **Untitled**. An empty list shows a message. If the request fails, dismiss
the error and press **Try again** to reload the list.

Selecting a card emits `game_selected(game_id)`. `Main` passes the ID to
`GameScreen.start_game()`. The game screen calls `get-game` with the selected ID,
then `get-board` with the fresh `boardId`, then `list-players` with the game ID.
The cards stay behind the spinner. If any request fails, the game screen
shows an error and the list stays open for retry. The game state stays unchanged.

The `GameState` autoload starts with a null game and an empty player dictionary.
Once all requests succeed, `GameScreen` calls `GameState.clear()` to discard any
previous game and players without emitting signals. `GameState.update_game()`
then stores the game and emits `game_updated(previous, current)`. `GameScreen` calls
`GameState.upsert_player()` for each player in server order. Each call emits
`player_updated(previous, current)` with the player already available by ID.
On first load, both signals pass `null` as the previous value. The screen then
displays the 3D board without pawns, a HUD or gameplay controls. The client
does not connect to Realtime.

## Game field

The white road winds through grassy hills, trees, rocks and wildflowers.
Gusts move across the meadow. Grass and flower stems bend faster than the
treetops. The road and tiles stay still in the wind.
The start at position zero is a white square platform with rounded
corners. It is 1.7 times as wide as a round tile and shares the road's color.
If the board defines a tile at zero, its tooltip still describes that tile.
The other tiles are round with white rims.
Bonus tiles are teal, penalties are coral and gifts are yellow. The finish
has a 4×4 graphite and ivory checkerboard and its own tooltip. It sits one
position beyond the highest tile returned by `get-board`. The last regular
tile keeps its color and tooltip.

Hover over the start, a tile or the finish to see its name and description.
The tooltip follows the pointer and disappears over the scenery or outside
the window. The game checks the object under the pointer even when only the
camera moves.

Tiles follow ascending position order. Their centers are equally spaced
along the full length of the curve, even when position numbers have gaps.
The local board has ten tiles plus the start and finish. The orthographic camera
looks down at about 45 degrees and sways gently over an 18-second cycle,
keeping the center of the board in place. Warm light and subtle glow
highlight the board. Soft cloud shadows drift across the meadow and road.
Depth fog softens the far edge. The 3D view uses 4× MSAA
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
