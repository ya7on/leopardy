class_name GameScreen
extends Node3D
## Loads the selected game and displays its field.

const ROAD_HEIGHT := 0.05
const TILE_HEIGHT := 0.22
const FINISH_HEIGHT := 0.225

@export_category("Board")
@export var tile_scene: PackedScene
@export var pawn_scene: PackedScene


## Loads the game before showing the field. A failed request stops the game.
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
	var surface_heights: Dictionary[int, float] = {
		0: TILE_HEIGHT,
		GameState.board.step_count: FINISH_HEIGHT,
	}
	for entry in GameState.board.tiles:
		var tile: Node3D = tile_scene.instantiate()
		tile.position = curve.sample_baked(step * entry.position)
		%Tiles.add_child(tile)
		surface_heights[entry.position] = TILE_HEIGHT

	for player in GameState.players.values():
		var pawn: Pawn = pawn_scene.instantiate()
		pawn.position = curve.sample_baked(step * player.position)
		pawn.position.y += surface_heights.get(player.position, ROAD_HEIGHT)
		%Pawns.add_child(pawn)

	UI.hide_loading()
	show()


## Reserved for leaving the game.
func close() -> void:
	pass
