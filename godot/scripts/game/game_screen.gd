class_name GameScreen
extends Node3D
## This screen loads the selected game and shows the field.

@export_category("Board")
@export var tile_scene: PackedScene
@export var pawn_scene: PackedScene


## This method loads the game, the players and the board.
## If a request returns an error, the client shows an alert. Then the process stops with status 1.
func open(game_id: String) -> void:
	UI.show_loading()
	var game := await Supabase.functions.invoke("get-game", {"gameId": game_id})
	if game.error != null:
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
	GameState.update_game(Game.new(game.data.game))
	GameState.update_board(Board.new(board.data))
	for entry in players.data.players:
		GameState.upsert_player(Player.new(entry))

	var curve: Curve3D = $Path3D.curve
	var step := curve.get_baked_length() / GameState.board.step_count
	for entry in GameState.board.tiles:
		var tile: TileView = tile_scene.instantiate()
		tile.kind = entry.kind
		tile.position = curve.sample_baked(step * entry.position)
		%Tiles.add_child(tile)

	for player in GameState.players.values():
		var pawn: Pawn = pawn_scene.instantiate()
		pawn.player_id = player.id
		pawn.position = curve.sample_baked(step * player.position)
		%Pawns.add_child(pawn)

	UI.hide_loading()
	show()


## This method has no effect.
func close() -> void:
	pass
