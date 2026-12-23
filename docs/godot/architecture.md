# Godot client

Players sign in, select a game and see the board as it was when they opened it.
The [game API](../game/api.md) also supports dice rolls, purchases and inventory.
The client has no controls for these actions and does not start a
[Realtime](../../godot/scripts/supabase/realtime.gd) subscription.

## Screen flow

[Main](../../godot/scripts/main.gd) switches screens using signals wired in
[main.tscn](../../godot/scenes/main.tscn).

1. [AuthScreen](../../godot/scripts/auth/auth_screen.gd) tries to restore a
   session before showing the email and password form. Both paths emit
   `signed_in` on success.
2. [GamesScreen](../../godot/scripts/games/games_screen.gd) calls `list-games`
   and builds one card per game in server order. The player can retry a failed
   request. Selecting a card emits `game_selected` with the game ID.
3. [GameScreen](../../godot/scripts/game/game_screen.gd) calls `get-game` and
   `list-players` with the game ID, then `get-board` with the returned board ID.
   Once all three requests succeed, it clears and repopulates the
   [GameState](../../godot/scripts/game/game_state.gd) autoload and builds
   the field. A failed request displays a localized alert and stops the game.

The [UI](../../godot/scripts/ui/ui.gd) autoload queues recoverable errors and
keeps the spinner visible until all loading operations finish.

## Session

The [Supabase](../../godot/scripts/supabase/supabase.gd) autoload shares one
in-memory [session](../../godot/scripts/supabase/auth.gd) across screens.
**Remember me** stores only the refresh token in plain text in `user://auth.token`.
Restoring a session rotates the saved token. Rejection clears it, while a
network failure preserves it for the next launch. A successful sign-in with the
box unchecked clears any saved token. There is no background refresh or sign-out UI.

## Board layout

The [field scene](../../godot/scenes/game/game_screen.tscn) uses one `Path3D`
for the road. The start, finish, each tile and each pawn have their own
`PathFollow3D` parent on that path. `RouteStart` and `RouteEnd` keep the
platforms at the two ends of the curve.

[Board](../../godot/scripts/models/board.gd) sets the step count to the
highest tile position plus one, with a minimum of one. For each tile and
pawn, `GameScreen` sets the parent's `progress_ratio` to the board position
divided by the step count. Missing positions leave gaps.

`GameState.players` uses the in-game player ID as its key. Each
[player](../../godot/scripts/models/player.gd) also carries the Auth user ID.
`GameScreen` subscribes to `GameState.player_updated` before loading players
into the state. The first update for each ID places a
[pawn](../../godot/scripts/game/pawn.gd) at the player's current position.
When a player moves, `GameScreen` animates the `progress_ratio` of that
pawn's parent at a default speed of 0.3 seconds per step.
Balance changes alone leave the pawn in place. Pawns at the same position
overlap. See [board assets](assets.md) for models and colors.

## Project files

- Godot selects Russian or English from the system locale and falls back to
  English. Edit [translations.csv](../../godot/translations/translations.csv),
  let Godot reimport it and commit both generated `.translation` files with it.
- Let Godot manage `.godot/`, `.uid` and `.import` files. Never edit them by hand.
- Change [project.godot](../../godot/project.godot) only when the task requires
  project settings or Input Map changes.

See [development](../development.md) for local setup and checks.
