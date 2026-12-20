# Code map

- `project.godot` sets the main scene, renderer, production Supabase settings
  and local debug overrides.
- `scenes/main.tscn` and `scripts/main.gd` use the result of `restore_session()`
  to choose the initial screen. Selecting a game opens the field and starts
  Realtime for the game and the signed-in user.
- `scenes/auth/auth_screen.tscn` and `scripts/auth/auth_screen.gd` handle
  email and password input, the Remember me checkbox and sign-in errors.
- `scenes/menu/menu_theme.tres` styles the sign-in screen, games list,
  board tooltips, inventory, rewards and errors.
  In the same directory, `backdrop.gdshader` animates the leopard print and
  `gloss.gdshader` adds highlights to titles, the sign-in button and play icons.
- `scenes/games/games_screen.tscn` and `scripts/games/games_screen.gd` list
  games with `list-games`, create a `scenes/games/game_card.tscn` button for
  each game and load the selected board with `get-board`.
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
- `scripts/game/game_state.gd` holds the roster for one game. It loads
  `list-players` after each game subscription and applies `player.updated`.
  Both sources use `scripts/models/player.gd` for player ID, position and coins.
  It matches the ID from `get-my-player` to the roster and reports the local
  balance and signed changes. It combines the last roll from that response
  with `player-private.updated` events for the selected game.
  It submits `daily-roll`, tracks the finish via `get-game` and `game.updated`,
  and maps private `inventory.added` events to item kinds using `list-items`.
  It also resolves `list-my-inventory` against that catalog and holds the
  `use_item` placeholder.
- `scripts/game/coin_counter.gd` animates the amount in the game screen's
  `CoinCounter`. The icon comes from `assets/exports/coin_stack.svg`.
- `scripts/game/dice_button.gd` controls the top-right `DiceButton` and its
  UTC countdown. `assets/exports/dice.svg` contains the available and used
  textures. `scripts/game/game_screen.gd` fits both counters on narrow screens.
- `scenes/game/dice_roll_popup.tscn` isolates the die and its shadow in a
  transparent `SubViewport` above the gradient in `scripts/game/roll_table.gdshader`.
  `scripts/game/dice_roll_popup.gd` controls the orbit, landing and fade.
  `scenes/game/die_3d.tscn` pairs `scripts/game/die_3d.gd` for edge turns
  and numeric results with `scripts/game/die.gdshader` for bevels and pips.
- `scenes/menu/error_popup.tscn` and `scripts/menu/error_popup.gd` display
  a localized message with a dismiss button.
- `DiceButton/Inventory` uses the pouch icon in `assets/exports/inventory.svg`
  and opens `scenes/game/inventory_popup.tscn`.
  `scripts/game/inventory_popup.gd` builds the grid from
  `scenes/game/inventory_slot.tscn` and confirms the selected copy.
  `scenes/game/item_studio.tscn` supplies the camera and lights for the
  static inventory previews and animated rewards.
- `scripts/game/game_screen.gd` starts the roll, holds the local pawn until
  the result fades out and queues balance changes and inventory additions
  for `scenes/game/reward_popup.tscn` and waits for the local pawn to arrive.
  `scripts/game/reward_popup.gd` sets the localized labels and spins the
  selected model in a separate `SubViewport` with its own camera and lights.
- `scenes/game/banana.scn` and `scenes/game/magnet.scn` contain the editable
  3D item models, including their individual meshes and materials.
- `scenes/game/coin.tscn` defines the gold disk, raised rims and a shared
  `TextMesh` for the dollar sign on each side.
- `scenes/game/pawn.tscn` has a `PathFollow3D` root, a per-instance plastic
  material and an ordered list of shapes. Each scene in `scenes/game/pawns/`
  defines one model and its hover area. `scripts/game/pawn.gd` selects the
  shape and palette color by player ID and controls movement and spacing.
- `scripts/game/game_screen.gd` checks the coin counter, die and pouch before
  casting a ray from the camera to pick the nearest pawn or tile area.
  `scripts/game/board_tooltip.gd` positions the shared tooltip and displays
  the localized title and optional tile description.
- `scripts/models/get_board_response.gd` maps board positions to tile kinds.
  `scripts/game/game_screen.gd` places instances of `scenes/game/tile.tscn`
  along the curve, colors their faces by kind, applies `scripts/game/finish.gdshader`
  to a separate finish at the highest position plus one and rotates `CameraPivot`
  around the center of the board while the game screen is visible.
  It also matches pawns to players by ID and groups them by tile.
- `scripts/models/get_me_response.gd` and `scripts/models/list_games_response.gd`
  convert Edge Function payloads into typed responses. `scripts/models/game.gd`
  maps each game to snake_case fields and keeps UTC timestamps as strings.
- `scripts/supabase/http.gd` sends HTTP requests and returns the status,
  raw response bytes and transport errors.
- `scripts/supabase/supabase.gd` builds project URLs and headers, adds the
  access token when signed in and handles JSON requests and responses.
  In the same directory, `auth.gd` manages sign-in and session restoration,
  `token_storage.gd` provides static methods to manage the token in `user://`,
  and `functions.gd` invokes Edge Functions.
- `scripts/supabase/realtime.gd` owns one WebSocket, signals each confirmed
  subscription, sends heartbeats and rejoins private topics after a disconnect.
- `translations/translations.csv` supplies Russian and English UI strings.
- `scripts/tests/daily_roll.gd` checks the finish and timing of a winning roll
  with a simulated early player update. After importing the project, run
  `godot --headless --fixed-fps 60 --script res://scripts/tests/daily_roll.gd`
  from the Godot project directory.
- `scripts/tests/inventory.gd` checks inventory loading, selection, cancellation,
  confirmation and retries with local responses. Run
  `godot --headless --fixed-fps 60 --script res://scripts/tests/inventory.gd`.
- `scripts/` holds GDScript files. See [code style](code-style.md).
- `assets/sources/` holds editable originals and `assets/exports/` holds game assets.
- `export_presets.cfg` defines the HTML5 export.
