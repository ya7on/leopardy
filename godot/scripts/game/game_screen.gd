class_name GameScreen
extends Node3D
## Loads the selected game and displays its field.

@export_category("Board")
@export var tile_scene: PackedScene


## Loads the game before showing the field. A failed request stops the game.
func open(game_id: String) -> void:
	UI.show_loading()
	for tile in %Tiles.get_children():
		tile.queue_free()

	var game := await Supabase.functions.invoke("get-game", {"gameId": game_id})
	if game.error != null:
		ProcessHelpers.fatal("GAME_LOAD_FAILED")
		return

	var my_player := await Supabase.functions.invoke("get-my-player", {"gameId": game_id})
	if my_player.error != null:
		ProcessHelpers.fatal("GAME_LOAD_FAILED")
		return

	var players := await Supabase.functions.invoke("list-players", {"gameId": game_id})
	if players.error != null:
		ProcessHelpers.fatal("GAME_LOAD_FAILED")
		return

	var board := await Supabase.functions.invoke("get-board", {"boardId": game.data.game.boardId})
	if board.error != null:
		ProcessHelpers.fatal("GAME_LOAD_FAILED")
		return

	GameState.clear()
	GameState.update_player_private(PlayerPrivate.new(my_player.data))
	GameState.update_game(Game.new(game.data.game))
	for entry in players.data.players:
		GameState.upsert_player(Player.new(entry))

	var tiles: Array = board.data.tiles
	if not tiles.is_empty() and tiles.back().position > 0:
		var curve: Curve3D = $Path3D.curve
		var step: float = curve.get_baked_length() / (tiles.back().position + 1)
		for entry in tiles:
			if entry.position <= 0:
				continue
			var tile: Node3D = tile_scene.instantiate()
			tile.position = curve.sample_baked(step * entry.position)
			%Tiles.add_child(tile)

	UI.hide_loading()
	show()


## Hides the field without unloading the scene.
func close() -> void:
	hide()
