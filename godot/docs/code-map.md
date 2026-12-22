# Code map

- `project.godot` sets the main scene, renderer, production Supabase settings
  and local debug overrides.
- `scenes/main.tscn` connects both screen signals to `scripts/main.gd`.
  `Main` instantiates `GameScreen` when the user selects a game and passes
  the selected ID to `GameScreen.open(game_id)`.
- `scenes/auth/auth_screen.tscn` and `scripts/auth/auth_screen.gd` use
  `Supabase.auth` to restore the session and handle password sign-in.
  Both successful paths emit `signed_in`.
- `scenes/ui/ui.tscn` and `scripts/ui/ui.gd` provide the `UI` autoload.
  It creates one `scenes/ui/error_popup.tscn` instance per queued message
  and counts pending requests for the spinner. `scripts/ui/error_popup.gd`
  focuses the confirm button. `scripts/ui/loading_overlay.gd` handles input
  while loading.
- `scenes/ui/menu_theme.tres` styles the sign-in screen, games list and errors.
- `scenes/games/games_screen.tscn` and `scripts/games/games_screen.gd` list
  games with `list-games`, create a `scenes/ui/game_card.tscn` button for
  each game and emit `game_selected` with the selected game ID.
- `scripts/game/game_screen.gd` loads the game, players and board into
  `GameState`. Before showing the field, it places `scenes/game/tile.tscn`
  instances under `Path3D/Tiles` and one `scenes/game/pawn.tscn` instance
  per player under `Path3D/Pawns`.
- `scenes/game/tile.tscn` inherits `assets/exports/models/tile/tile.glb`.
  Tiles share a rim material and each has its own face material.
  `scripts/game/tile_view.gd` colors the face by tile kind. Edit the three
  colors under Appearance in the tile root's Inspector.
- `scripts/game/pawn.gd` selects a shape and color using the player ID.
  Edit the shape list and palette in `scenes/game/pawn.tscn`.
- `scenes/game/shapes/classic.tscn` inherits `assets/exports/models/pawn/pawn.glb`.
  Its root uses `scripts/game/pawn_shape.gd` to color the base, body and head.
- `scenes/game/game_screen.tscn` defines the field, light and camera.
  The `Ground` plane receives shadows beneath the board.
  Edit the `Path3D` curve to reshape the narrow white road. Its `Road`
  child sweeps a rectangular profile along the curve and uses
  `scenes/game/road_material.tres`.
- `Path3D/Start` instances `assets/exports/models/start/start.glb` at a fixed position.
  `Path3D/RouteEnd/Finish` instances `assets/exports/models/finish/finish.glb`.
  `RouteEnd` keeps the finish at the last point of the curve.
- `scripts/models/get_me_response.gd` and `scripts/models/list_games_response.gd`
  convert Edge Function payloads into typed responses. `scripts/models/game.gd`
  maps `turnNumber` to `turn_number` and keeps UTC timestamps as strings.
- `project.godot` registers `scripts/game/game_state.gd` as the `GameState` autoload.
  It holds the active game, board and players keyed by player ID.
  `update_game()` emits `game_updated(previous, current)` after storing the game.
  `update_board()` emits `board_updated(previous, current)` after storing the board.
  `upsert_player()` emits `player_updated(previous, current)` after each write.
- `scripts/models/board.gd` maps the `get-board` response to an ordered array
  of tiles and computes the step count from start to finish.
  `scripts/models/tile.gd` stores the ID, position and kind.
- `scripts/models/player.gd` stores each player's ID, Auth user ID, position
  and coin balance.
- `scripts/supabase/http.gd` sends HTTP requests and returns the status,
  raw response bytes and transport errors.
- `scripts/supabase/supabase.gd` is the `Supabase` autoload. It configures
  the shared clients, adds the access token when signed in and handles
  JSON requests and responses.
  In the same directory, `auth.gd` manages sign-in and session restoration,
  `token_storage.gd` provides static methods to manage the token in `user://`,
  and `functions.gd` invokes Edge Functions.
- `scripts/supabase/realtime.gd` implements the `Supabase.realtime` WebSocket
  client. It stays idle until `start()` is called.
- `scripts/utils/process_helpers.gd` provides `ProcessHelpers.fatal()` for
  localized system alerts that stop the game with exit code 1.
- `translations/translations.csv` supplies Russian and English UI strings.
  Edit the CSV and let Godot reimport it. Commit the generated `.translation`
  files with the CSV so the first launch can load them.
- `scripts/` holds GDScript files. See [code style](code-style.md).

## Assets and export

- Mirror `<type>/<name>/` under `assets/sources/` for originals and
  `assets/exports/` for game assets. Group standalone files by type
  (`models/`, `textures/`, `materials/`, `sounds/`), even for a single model.
- Edit `assets/sources/models/<name>/<name>.bbmodel` in Blockbench. Export to
  `assets/exports/models/<name>/<name>.glb` at 16 model units per meter.
  Keep the origin at the bottom center.
- Keep the tile and classic pawn white. Preserve mesh names and order under
  `Parts` for Godot's material overrides. The tile uses `Rim` and `Face`.
  The classic pawn uses `Base`, `Body` and `Head`.
- Export `start.bbmodel` and `finish.bbmodel` with their textures embedded.
  Both platforms use the same outline with clipped corners. The finish
  texture maps the checkerboard to the top and the white border to the sides.
- `export_presets.cfg` defines the HTML5 export.
