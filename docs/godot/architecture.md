# Godot client

After sign-in, the client requests the games of the user and the available boards.
When the user selects a game, the client subscribes to [Realtime](../../godot/scripts/supabase/realtime.gd).
Then the client gets the game, players, users, board, catalog and inventory.
The data can change between requests.
The [game API](../game/api.md) gives access to rolls, purchases and inventory.

## Screen flow

[Main](../../godot/scripts/main.gd) changes screens in response to signals.
The file [main.tscn](../../godot/scenes/main.tscn) gives the signal connections.

If the URL scheme is not permitted, the Supabase autoload does not create `Supabase.auth`.
The client shows the alert for `SUPABASE_INVALID_URL`. Then the process stops with status 1.
Without `Supabase.auth`, `AuthScreen.open()` has no effect.

1. [AuthScreen](../../godot/scripts/auth/auth_screen.gd) calls `restore_session()` if `Supabase.auth` is available.
   If `restore_session()` returns `false`, the screen shows the form for the email address and password.
   The screen also shows a [display name](../supabase/architecture.md#user-metadata) field and a **Sign in as guest** button.
   For guest sign-in, the client sends only the display name to Supabase Auth.
   The screen emits `signed_in` when it restores a session or the user signs in.
2. [GamesScreen](../../godot/scripts/games/games_screen.gd) calls `list-games`.
   It makes one card for each game in the sequence from the server.
   If the list is empty, the screen shows a message.
   If there is a request error, the user can try again.

   The screen also calls [`list-boards`](../game/api.md#edge-functions) and selects the first board in the list.
   If the list is empty or the request returns an error, the user cannot select a board or press **Create**.
   The **Create** button sends the selected board ID to `create-game`.
   If the user supplies a game name, the request includes the name.
   If the request returns an error, the screen keeps the name and the selected board.

   The user can also select a card or enter a join code above the list.
   For a join code, the **Join** button and the **Enter** key send the same [`join-game`](../game/api.md#edge-functions) request.
   If the request returns an error, the screen shows a message.
   When the user selects a card, the screen emits `game_selected` with the game ID.
   The screen emits the same signal when `create-game` or `join-game` returns a game.
3. [GameScreen](../../godot/scripts/game/game_screen.gd) connects a temporary listener to `broadcast_received`.
   It starts a subscription to `game:<gameId>` and waits for `subscribed`.
   While the screen loads the game data, the listener puts the events in a FIFO queue in `open()`.
   If the server rejects the subscription, the spinner stays on the screen.
   After the server accepts the subscription, the screen calls `get-game`, then `list-players`, with the game ID.
   The screen uses the Auth user ID in the session to identify the player in the response from `list-players`.
   If this player is missing, the client shows a localized alert. Then the process stops with status 1.
   The screen keeps the player ID in `_my_player_id`.
   It calls `list-users-by-ids` with the Auth user IDs from `list-players`. Each request contains a maximum of 100 IDs.
   It calls `get-board` with the board ID from `get-game`.
   It calls `list-items` for the catalog, then `list-my-inventory` with the game ID.
   It calls `list-effects` with the same game ID for the effects of all players.
   After the client gets all responses without errors, the screen clears the [GameState](../../godot/scripts/game/game_state.gd) autoload.
   It loads the data from the responses into the autoload.
   It disconnects the temporary listener and uses the events in the queue to update `GameState`.
   Then it connects `_on_broadcast_received()` to `broadcast_received` for subsequent events.
   The screen makes the field and selects the camera and turn controls from this state.
   After a network failure, the client does not get the players again.
   If a request for the initial game data returns an error, the client shows a localized alert.
   Then the process stops with status 1.

When `GameScreen` opens, it shows `GameUI` only if `state.type` is different from `finished`.
In the top left corner, `CoinsLabel` shows the balance of the local player.
`GameScreen` sets the initial value after it uses the events in the queue to update `GameState`.

Before the [start](../game/rules.md), all players see the same [join code](../game/api.md#edge-functions) from `Game.joinCode`.
The screen compares `Game.createdBy` with the Auth user ID in the session.
Only the creator sees **Start game**. Other players see **Waiting for the game to start**.
When the screen receives `game.updated` for the start, it hides the join code.
It shows the turn label and the game buttons for all players.

Only the current player can use the **Roll the die** and **Inventory** buttons.
For `player_turn`, the screen compares `state.playerId` with `_my_player_id` at load time and after each `game_updated` signal.
The label at the top of the screen shows **Your turn** or **Another player's turn**.
After the last roll, the screen hides the label and the two buttons stay disabled.

All players can press the **Shop** button below **Inventory** during each turn.
The button calls `UI.show_shop()` without a server request.
When the [shop window](../../godot/scenes/ui/shop_popup.tscn) opens, [ShopView](../../godot/scenes/ui/shop_view.tscn) reads `GameState.items`.
It shows the name and price of each item with a price of 0 or more coins.
If no item has a price, the window shows a message.

When the user selects an item, `ShopView` emits `item_selected` with the catalog item ID.
[ShopPopup](../../godot/scripts/ui/shop_popup.gd) hides the window and calls `UI.show_loading()`.
It sends one `buy-item` request with the game ID and the item ID.
When the request completes, `ShopPopup` calls `UI.hide_loading()`.
Then the window closes. If the request returns an error, the client shows a localized error message.

After a purchase, `GameScreen` gets the new balance from the `player.updated` event.

For each [catalog item](../../godot/scripts/models/item.gd), `GameState.upsert_item()` puts the item in `GameState.items` and emits `item_updated`.
For each [copy](../../godot/scripts/models/inventory_item.gd), `GameState.upsert_inventory_item()` puts the copy in `GameState.inventory` and emits `inventory_item_updated`.
The key for each copy is its own ID.

`GameScreen` uses [inventory events](../game/api.md#private-broadcasts) to update only the inventory of the local player.
For `inventory.added`, it compares `inventoryItem.playerId` with `_my_player_id`.
If the IDs agree, it calls `GameState.upsert_inventory_item()` with the copy.
For `inventory.removed`, it compares `playerId` with `_my_player_id`.
If the IDs agree, it calls `GameState.remove_inventory_item()` with `inventoryItemId`.
If the method removes a copy, it emits `inventory_item_updated` with the removed copy and `null`.

For `inventory.added` and `inventory.removed`, `GameScreen` uses `playerId` to get the pawn and `itemId` to get the catalog item.
For `inventory.added`, these IDs are in `inventoryItem`.
If the pawn and the item are available, `_get_item_scene()` selects a scene for the item type.
Only the magnet has a scene.
`GameScreen` puts the magnet animation in the queue for pawn movements and camera changes.

For `inventory.added`, `_receive_item()` puts the magnet above the pawn of the player who gets it.
In 0.5 seconds, a `Tween` moves the magnet down into the pawn and decreases its `scale` to 0.
The magnet does not turn and the active camera does not change.
Then `_receive_item()` removes the model.

For `inventory.removed`, `_show_item()` puts the model above the pawn of the player who used the magnet.
A `Tween` increases the `scale` of the model from 0 to 1 in 0.3 seconds.
After 0.7 seconds, the `Tween` decreases the `scale` to 0 in 0.3 seconds.
Then `_show_item()` removes the model.

The **Inventory** button calls `UI.show_inventory()` without a server request.
[InventoryView](../../godot/scenes/ui/inventory_view.tscn) uses `item_id` to get the item type from the catalog.
It shows one [button](../../godot/scenes/ui/game_card.tscn) for each copy in `GameState.inventory`.
Each button shows the localized item name.
If the inventory is empty, the window shows a message.

When the user selects a copy, `InventoryView` emits `item_selected` with the copy ID.
For `targetMode = other_player`, `InventoryPopup` keeps this ID and hides `InventoryView`.
It shows [PlayerSelectionView](../../godot/scenes/ui/player_selection_view.tscn) in the same frame. The window stays in the queue.

`PlayerSelectionView` shows the other players in the sequence from `GameState.players`.
For each player with a user in `GameState.users`, it shows `display_name`.
If the name is missing, it shows **Player** and the number.
The first player in the game has number 1.
When `GameState` emits `user_updated`, the view sets the text on the button for that user to the display name.
If there are no other players, the window shows a message.

When the user selects a player, `PlayerSelectionView` emits `player_selected` with the player ID.
`InventoryPopup` hides the window and calls `UI.show_loading()`.
It sends one `use-item` request with the game, copy and player IDs.
When the request completes, `InventoryPopup` calls `UI.hide_loading()`.
Then the window closes. If the request returns an error, the client shows a localized error message.

The two views use the same **Close** button. It closes the window without a request.
When `InventoryPopup` receives `inventory_item_updated`, it calls `InventoryView.refresh()` to show the current inventory.

When `StartButton` or `RollButton` emits `pressed`, the screen calls `UI.show_loading()`.
It sends a `start-game` or `roll-dice` request with the game ID.
When the request completes, the screen calls `UI.hide_loading()`.
If the request returns an error, the screen shows a localized error message.
The screen uses the `player.updated` event to move the pawn.

The [UI](../../godot/scripts/ui/ui.gd) autoload uses one FIFO queue for [ErrorPopup](../../godot/scenes/ui/error_popup.tscn), [InventoryPopup](../../godot/scenes/ui/inventory_popup.tscn) and `ShopPopup`.
All three windows use [ModalPopup](../../godot/scripts/ui/modal_popup.gd).
When the current window emits `closed`, `UI` removes it and shows the next window in the queue.
It shows the spinner until the client completes all load operations.

The `transition_to(target)` method of the [CameraUtils](../../godot/scripts/utils/camera.gd) autoload moves the view between perspective cameras.
It uses a temporary camera for 0.5 seconds.
The `WorldEnvironment` in `GameScreen` sets the ambient light for the pawn cameras and the temporary camera.

## Error reports

The [Sentry](../../godot/scripts/sentry.gd) autoload starts before the other autoloads.
If `sentry/url` is empty, the autoload does not register a logger.
With a URL, the logger emits `error_logged` for each error or warning.
The autoload uses `CONNECT_DEFERRED` to send the report from the main thread.
The report level is `warning` for warnings and `error` for errors.
For 60 seconds after each request starts, the autoload ignores events with the same type, file path, line number, `code` and `rationale`.
The report includes the full error message, the call stack, the platform and the game version.
Each frame keeps the full file path from Godot in `filename`, for example `res://scripts/game/game_screen.gd`.
The logger sets `in_app` to `true` for paths that start with `res://` and to `false` for all other paths.
Each report includes `extra.code` and `extra.rationale`. The logger sends these values without changes.
For `message`, the logger uses `rationale` if available. If `rationale` is empty, it uses `code`.
If the two fields are empty, the logger uses the file path and line number.
Do not put tokens or personal data in error messages.

For a fatal error, [ProcessHelpers](../../godot/scripts/utils/process_helpers.gd) calls `Sentry.fatal()` directly.
The report level is `fatal`. The message and `extra.code` contain the translation key.
The 60-second limit does not apply to these reports.
The client waits a maximum of 2 seconds for the HTTP response.
If `sentry/url` is empty, the client skips the request.
Then the client shows a localized alert.
When the user closes the alert, the client calls `SceneTree.quit(1)`.

## Session

The [Supabase](../../godot/scripts/supabase/supabase.gd) autoload keeps one [session](../../godot/scripts/supabase/auth.gd) in memory for all screens.
For guest sign-in, the client automatically tries to save the refresh token as plain text in `user://auth.token`.
For password sign-in, the client does this only with **Remember me**.
When the client restores the session, it tries to replace the saved token.

If the refresh request gives HTTP 400, 401 or 403, the client tries to remove the saved token.
If there is a network error, the client keeps the token for the next start.
If the user signs in with a password without **Remember me**, the client tries to remove the saved token.
If the client cannot save or remove a token, it gives a warning.
The client has no background refresh and no sign-out control.

## Board layout

[Board](../../godot/scripts/models/board.gd) keeps the tiles and [curve points](../../godot/scripts/models/curve_point.gd) from `get-board`.
Each point has a position and two offsets to its control points.
`GameScreen` uses these points in sequence to make a `Curve3D`.
It sets the curve on `Path3D` in the [field scene](../../godot/scenes/game/game_screen.tscn) before it adds the tiles and pawns.

The road uses the same curve.
Each platform, tile and [pawn](../../godot/scripts/game/pawn.gd) has a different `PathFollow3D` parent on the same path.
`RouteStart` keeps the start platform at the first point.
When `Path3D` emits `curve_changed`, `RouteEnd` puts the finish platform at the last point.

The position of each tile is its index in `board.tiles` plus one.
The finish position is the number of tiles plus one.
For each tile and pawn, `GameScreen` divides the board position by the finish position.
It sets `progress_ratio` on the parent node to the result.

The key in `GameState.players` is the player ID in the selected game.
Each [player](../../godot/scripts/models/player.gd) also has an Auth user ID.
This ID is the key for the [user](../../godot/scripts/models/user.gd) in `GameState.users`.
`GameScreen` calls `GameState.upsert_user()` for each user from `list-users-by-ids`.
This method keeps the new user data and emits `user_updated(previous, current)`.
If the server gives no data for this ID, `GameState.users.get(player.user_id)` returns `null`.
The player stays in the game.

For each player in `GameState.players`, `GameScreen` puts a [PawnFollower](../../godot/scenes/game/pawn_follower.tscn) at the position of the player.
The `PawnFollower` scene sets the scale of the `Pawn` node to 0.4 on each axis.
Then `GameScreen` connects `_on_player_updated()` to `GameState.player_updated` to make or move pawns for subsequent events.

At each board position, `GameScreen` selects a layout for the number of pawns.
The layouts use a 3 × 3 grid. One pawn uses the center.
After the ninth pawn, the screen uses the same nine positions again.

The screen calls `PawnFollower.place()` in player sequence to set the grid position of each pawn.
This method turns the grid offset 18° around the Y axis.
When the screen adds a pawn, it immediately sets the layout at that board position.

When `GameScreen` receives `player.created`, it ignores the event if the player ID is in `GameState.players`.
For a new ID, it calls `GameState.upsert_player()` immediately.
If the user is missing from `GameState.users`, the screen calls `list-users-by-ids` with the Auth user ID.
The screen can receive other events before the response.
If the request returns an error or no user, the client continues to show the player number.

While the mouse pointer is on a [pawn](../../godot/scenes/game/pawn.tscn), `PlayerInfo` shows the display name and balance above the pawn.
If the user is missing from `GameState.users`, the label uses **Player** and the player number for the name.
When `GameState` emits `user_updated`, `GameScreen` sets the name on the label for that user.
This change has no effect on the balance that the label shows during a coin animation.

The `PathFollow3D` node turns the pawn on the Y axis along the curve.
`RemoteTransform3D` sets only the global position of `CameraAnchor`.
With `top_level` set to `true`, `CameraAnchor` does not turn with the pawn.
Its `Camera3D` keeps the same offset from the path and points down at the board.

Each pawn starts with the `idle` animation.
[PawnShape](../../godot/scripts/game/pawn_shape.gd) sets the loop mode to `LOOP_LINEAR` for `idle` and `walk` in the `AnimationPlayer` of the model.

When `GameScreen` receives `player.updated`, it calls `GameState.upsert_player()` with the player from the event.
This method keeps the new player data and emits `player_updated`.
If the position changes after the board opens, `GameScreen` puts the pawn movement in a FIFO queue for all players.
At the start of each movement, `GameScreen` calls `Pawn.walk()`.
It uses a `Tween` to move the pawn along the curve.
When the `Tween` stops, `GameScreen` calls `Pawn.idle()` and sets `PawnFollower.board_position` to the destination.
Then it immediately updates the layout at the previous position and the destination.
It completes each movement before it starts the next movement.
The default value of `seconds_per_step` is 0.3 seconds for each step.
If only the balance changes, the pawn does not move.
The [asset guide](assets.md) gives the models and colors.

When the balance of an existing player changes, `GameScreen` puts one [coin](../../godot/assets/exports/models/coin/coin.glb) animation in the same queue.
If the position also changes, the pawn moves first.
At the start of the coin animation, `GameScreen` saves a reference to the active camera.
Then it selects the camera of the player whose balance changed.

If the balance increases, the coin moves down into the pawn.
If the balance decreases, the coin moves up out of the pawn.
The coin makes one turn about its vertical axis in 0.5 seconds.
Then `GameScreen` removes the coin.
`GameScreen` sets the balance in `PlayerInfo` to the value from the event that started the animation.
For the local player, it also sets `CoinsLabel` to this value.
Then it makes the saved camera active again.

## Effect tokens

[GameScreen](../../godot/scripts/game/game_screen.gd) uses `GameState.next_roll_cursed()` after a change to the turn or the effects.
If the [curse](../game/rules.md#cursed-dice) applies to the next roll, the pawn has one [token](../../godot/scenes/game/effect_token.tscn).
When the board opens, the screen shows the token immediately.
During the game, the token moves to the pawn when the player gets the effect.
The token moves up and disappears when the player rolls the die or the creator skips that turn.

[EffectLayer](../../godot/scripts/game/effect_layer.gd) uses the symbol and color of the token for the map and the player list.
The turn menu shows the effect name and the number of rolls.
When the user selects a token or puts the pointer on it, the client shows the effect and the applicable turn.

## Camera for each turn

At load time, `GameState.players` keeps the player IDs in the sequence from `list-players`.
Then it adds new IDs in the sequence of the `player.created` events.
In the lobby, `GameScreen` selects the first player in this sequence.
For each [turn](../game/rules.md#turns-and-movement), it selects the player with the ID in `state.playerId`.
After the last roll, it uses `state.winnerId`.
It uses the selected ID to get the camera from `_pawn_followers`.
When all pawns are on the board, `GameScreen` makes the selected camera active immediately.

When `GameScreen` receives `game.updated`, it calls `GameState.update_game()` with the game from the event.
This method keeps the new game data and emits `game_updated`.
If the selected player changes, `GameScreen` gets the camera for that player.
It puts the call to `CameraUtils.transition_to()` with that camera in the queue for pawn movements and coin animations.
If the camera is active when the call starts, the method completes immediately.

## Project files

Godot uses [default.tres](../../godot/themes/default.tres) as the project theme.
The background panels in `AuthScreen` and `GamesScreen` use the `Cardboard` variation.

Godot uses the system locale to select Russian or English. The fallback language is English.

1. Edit [translations.csv](../../godot/translations/translations.csv).
2. Let Godot import the file again.
3. Commit the CSV file with the two generated `.translation` files.

Let Godot manage `.godot/`, `.uid` and `.import` files. Do not edit these files manually.
Change [project.godot](../../godot/project.godot) only for necessary changes to project settings or the Input Map.

For local setup and checks, refer to [Development](../development.md).
