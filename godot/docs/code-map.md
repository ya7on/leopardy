# Code map

- `project.godot` sets the main scene, renderer, production Supabase settings
  and local debug overrides.
- `scenes/main.tscn` connects both screen signals to `scripts/main.gd`.
  `Main` calls `open()` and `close()` to switch screens. It passes the
  authenticated functions client to the games list and the selected ID to
  `GameScreen.open(game_id)`.
- `scenes/auth/auth_screen.tscn` and `scripts/auth/auth_screen.gd` initialize
  Supabase, restore the session and handle password sign-in. Both successful
  paths emit `signed_in`.
- `scenes/ui/ui.tscn` and `scripts/ui/ui.gd` provide the `UI` autoload.
  It creates one `scenes/ui/error_popup.tscn` instance per queued message
  and counts pending requests for the spinner. `scripts/ui/error_popup.gd`
  focuses the confirm button. `scripts/ui/loading_overlay.gd` handles input
  while loading.
- `scenes/ui/menu_theme.tres` styles the sign-in screen, games list and errors.
- `scenes/games/games_screen.tscn` and `scripts/games/games_screen.gd` list
  games with `list-games`, create a `scenes/ui/game_card.tscn` button for
  each game and emit `game_selected` with the selected game ID.
- `scenes/game/game_screen.tscn` defines the field, light and camera.
  `Path3D/Start` contains the white starting platform.
  Edit the `Path3D` curve to reshape the narrow white road. Its `Road`
  child sweeps a rectangular profile along the curve, and `RouteEnd` positions
  the round cap at the last point.
- `shaders/game/cloud_shadows.gdshader` scrolls two samples of the same
  seamless noise texture over the board. The `CloudShadows` plane sits
  above the trees and is offset toward the camera to cover the meadow.
- `scenes/game/meadow.scn` contains the terrain and scenery as a compressed
  Godot scene. Open it in Godot to move individual trees, rock groups and
  flower patches. The terrain follows the current road layout.
- `shaders/game/wind.gdshader` drives the shared `Wind` material on the
  meadow's `Plants` surfaces. In the material inspector, adjust `strength`,
  `speed` and `direction_degrees` for the whole field. Each plant stores its
  local pivot in `CUSTOM0.xyz` and flexibility in `CUSTOM0.w`. Vertex alpha
  controls how far each vertex bends, with zero anchoring the roots.
- `scripts/game/game_screen.gd` gently rotates the camera around the field.
- `scripts/models/get_me_response.gd` and `scripts/models/list_games_response.gd`
  convert Edge Function payloads into typed responses. `scripts/models/game.gd`
  maps each game to snake_case fields and keeps UTC timestamps as strings.
- `project.godot` registers `scripts/game/game_state.gd` as the `GameState` autoload.
  It holds the active game and its players keyed by player ID.
  `update_game()` emits `game_updated(previous, current)` after storing the game.
  `upsert_player()` emits `player_updated(previous, current)` after each write.
- `scripts/models/player.gd` stores each player's ID, position and coin balance.
- `scripts/supabase/http.gd` sends HTTP requests and returns the status,
  raw response bytes and transport errors.
- `scripts/supabase/supabase.gd` builds project URLs and headers, adds the
  access token when signed in and handles JSON requests and responses.
  In the same directory, `auth.gd` manages sign-in and session restoration,
  `token_storage.gd` provides static methods to manage the token in `user://`,
  and `functions.gd` invokes Edge Functions.
- `scripts/supabase/realtime.gd` contains the WebSocket client. The app
  does not instantiate it or subscribe to any channels.
- `translations/translations.csv` supplies Russian and English UI strings.
  Edit the CSV and let Godot reimport it. Commit the generated `.translation`
  files with the CSV so the first launch can load them.
- `scripts/` holds GDScript files. See [code style](code-style.md).

## Standalone visuals

- `scenes/game/tile.tscn` and `shaders/game/finish.gdshader` contain the round
  tile model and checkerboard finish shader.

- `scenes/game/pawns/classic.tscn` contains the default pawn model.
  The board does not instantiate it.

## Assets and export

- `assets/sources/` holds editable originals and `assets/exports/` holds game assets.
- `export_presets.cfg` defines the HTML5 export.
