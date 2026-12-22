# Runtime

Open `godot/project.godot` in Godot 4.8 and press F5. The `Supabase` autoload
initializes `Supabase.auth`, `Supabase.functions` and `Supabase.realtime`
before the main scene loads. They share one session across screens.

`AuthScreen` keeps the sign-in form hidden while restoring a saved session.
A successful restore opens the games screen directly. If there is no saved
token or restoration fails, the form appears on a solid blue background.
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

Before restoring a session, `Supabase` checks only the URL scheme.
It accepts `https://` and allows `http://` when `supabase/allow_http` is enabled.
An unsupported scheme triggers a localized system alert before sign-in.
Dismissing it stops the game with exit code 1. On the Web, the browser tab
stays open. There is no startup health request.

All three screens share the `UI` autoload.
Each call to `UI.show_loading()` starts a loading operation. A spinner covers
the current screen until every caller has called `UI.hide_loading()`. This
keeps the spinner visible when sign-in starts loading the games list.

For recoverable errors, screens call `UI.show_error()` with a translation key.
The first error opens immediately and focuses the confirm button. When the
user confirms, the popup emits `closed` and queues itself for deletion.
The UI listens for `closed` to show the next error in arrival order.
Messages wrap on narrow screens, and the popup scrolls vertically if it
exceeds the window height.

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
The screen calls `Supabase.functions.invoke("list-games")` once and lists
game names in server order.
The centered list panel adapts to the window up to 560 by 556 pixels including
padding. Cards scroll under a fixed title, and keyboard focus keeps the
selected card in view.
The local account should see **Тестовая игра**. Games without a name appear
as **Untitled**. An empty list shows a message. If the request fails, dismiss
the error and press **Try again** to reload the list.

## Opening a game

Selecting a card closes the list and creates a hidden `GameScreen` instance.
`GameScreen.open(game_id)` shows the spinner and calls `get-game` followed by
`list-players` with the selected `gameId`. The screen then calls `get-board`
with the `boardId` returned by `get-game`.

After all three requests succeed, the screen clears the previous `GameState`,
stores the game, board and players, then places the tiles and pawns before
showing the field.
The screen does not connect to Realtime.

`Game.turn_number` counts completed turns across all players. Both the games
list and the game screen read it from `turnNumber`. Each entry in
`GameState.players` is keyed by `Player.id` and stores the Supabase Auth
user ID in `Player.user_id`.

`GameState.board` holds the board ID, name and all tiles in ascending position
order. The screen reads `GameState.board.tiles` to place the tiles.

If any request fails, a localized system alert appears over the spinner.
Dismissing it stops the game with exit code 1. On the Web, the browser tab
stays open.

## Game field

The white road winds across a solid graphite surface (`#353C4A`).
The plain white platform marks the start at position 0. The finish platform
has an 8×8 checkerboard with a white border and sits one step past the
highest tile position. Both platforms remain visible even on an empty board.

The screen divides the curve length
by `GameState.board.step_count` and places each tile at its position times
the resulting step length. Missing positions leave gaps. An empty board has
one step from start to finish and displays no tiles. Use positive positions
to keep the start clear. Godot places zero and negative offsets at the start.

`GameScreen` assigns each tile's `kind` to `TileView` before adding it to the
field. In `_ready()`, each tile colors its own face green for `bonus`, red
for `penalty` or gold for `gift`. All rims stay white.

The screen places each pawn directly on the curve at `Player.position`
times the step length. Pawns at the same position overlap.
The screen places pawns only when the game opens. Later player updates
do not move them.

`GameScreen` sets `Pawn.player_id` before adding the pawn to the field.
In `_ready()`, the pawn uses the low 16 bits of the ID hash modulo the
palette size to select a color and the high 16 bits modulo the shape count
to select a shape. The pawn instantiates only that shape and calls
`PawnShape.set_color()` before adding it to the scene tree.

The classic shape assigns the same material to the base, body and head.
Godot's Local To Scene setting gives each instance its own copy of that
material, so changing one pawn's color leaves the others unchanged.

The current set contains one classic shape and 64 colors. Players can
share an appearance. The same ID keeps its appearance across visits
as long as the lists and their order stay the same.

The orthographic camera looks down at 45 degrees. Neutral ambient light
and a white directional light illuminate the board. The platforms, tiles
and road cast shadows on the ground. The 3D view uses 4× MSAA to smooth
the tile rims and road edges.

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
