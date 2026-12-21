# Code map

- `project.godot` sets the main scene, renderer, production Supabase settings
  and local debug overrides.
- `scenes/main.tscn` and `scripts/main.gd` use the result of `restore_session()`
  to choose the initial screen. `Main` passes the selected game ID to
  `GameScreen.start_game()` and hides the list on success.
- `scenes/auth/auth_screen.tscn` and `scripts/auth/auth_screen.gd` handle
  email and password input, the Remember me checkbox and sign-in errors.
- `scenes/menu/ui.tscn` and `scripts/menu/ui.gd` provide the `UI` autoload.
  It queues messages for `scenes/menu/error_popup.tscn` and counts pending
  requests for the spinner drawn by `scripts/menu/loading_overlay.gd`.
- `scenes/menu/menu_theme.tres` styles the sign-in screen, games list,
  board tooltips, inventory, rewards and errors.
  In the same directory, `backdrop.gdshader` animates the leopard print and
  `gloss.gdshader` adds highlights to titles, the sign-in button and play icons.
- `scenes/games/games_screen.tscn` and `scripts/games/games_screen.gd` list
  games with `list-games`, create a `scenes/games/game_card.tscn` button for
  each game and emit `game_selected(game_id)` when a card is pressed.
- `scenes/game/game_screen.tscn` defines the field, light and camera.
  `Path3D/Start` contains the white platform and its matching hover polygon.
  Edit the `Path3D` curve to reshape the narrow white road. Its `Road`
  child sweeps a rectangular profile along the curve, and `RouteEnd` positions
  the round cap at the last point.
- `scripts/game/cloud_shadows.gdshader` scrolls two samples of the same
  seamless noise texture over the board. The `CloudShadows` plane sits
  above the trees and is offset toward the camera to cover the meadow.
- `scenes/game/meadow.scn` contains the terrain and scenery as a compressed
  Godot scene. Open it in Godot to move individual trees, rock groups and
  flower patches. The terrain follows the current road layout. Check the
  clearance around the tiles after editing `Path3D`.
- `scripts/game/wind.gdshader` drives the shared `Wind` material on the
  meadow's `Plants` surfaces. In the material inspector, adjust `strength`,
  `speed` and `direction_degrees` for the whole field. Each plant stores its
  local pivot in `CUSTOM0.xyz` and flexibility in `CUSTOM0.w`. Vertex alpha
  controls how far each vertex bends, with zero anchoring the roots.
- `scripts/game/game_screen.gd` calls `get-game`, `get-board` and `list-players`,
  fills `GameState` and displays the board. It casts a ray from the camera
  to pick the tile under the cursor.
  `scripts/game/board_tooltip.gd` positions the shared tooltip and displays
  the localized tile name and description.
- `scripts/models/get_board_response.gd` maps board positions to tile kinds.
  `scripts/game/game_screen.gd` places instances of `scenes/game/tile.tscn`
  along the curve, colors their faces by kind, applies `scripts/game/finish.gdshader`
  to a separate finish at the highest position plus one and rotates `CameraPivot`
  around the center of the board while the game screen is visible.
- `scripts/models/get_me_response.gd` and `scripts/models/list_games_response.gd`
  convert Edge Function payloads into typed responses. `scripts/models/game.gd`
  maps each game to snake_case fields and keeps UTC timestamps as strings.
- `project.godot` registers `scripts/game/game_state.gd` as the `GameState` autoload.
  It holds the active game and its players keyed by player ID.
  `update_game()` emits `game_updated(previous, current)` after storing the game.
  `upsert_player()` emits `player_updated(previous, current)` after each write.
- `scripts/models/list_players_response.gd` maps each entry in server order
  to a `Player` with an ID, position and coin balance in `scripts/models/player.gd`.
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
- `scripts/tests/board.gd` checks start and finish placement and the last
  regular tile. After importing the project, run
  `godot --headless --script res://scripts/tests/board.gd` from the Godot
  project directory.
- `godot --headless --script res://scripts/tests/ui.gd` checks overlapping
  loading requests, error order and keyboard focus.
- `scripts/` holds GDScript files. See [code style](code-style.md).

## Standalone visuals

These components are available in the project and are separate from the
running board scene.

- `scenes/game/pawn.tscn` and `scripts/game/pawn.gd` provide the pawn
  shapes, colors and movement animations.
- `scenes/game/dice_roll_popup.tscn` displays the animated die with
  `scripts/game/die_3d.gd` and the roll table shader.
- `scenes/game/reward_popup.tscn` displays the coin and item models.
  `scenes/game/item_studio.tscn` supplies their camera and lights.
- `scenes/game/inventory_popup.tscn` and `scenes/game/inventory_slot.tscn`
  provide the inventory and confirmation layouts without data loading
  or item actions.

## Assets and export

- `assets/sources/` holds editable originals and `assets/exports/` holds game assets.
- `export_presets.cfg` defines the HTML5 export.
