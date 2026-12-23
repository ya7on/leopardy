class_name GameScreen
extends Node3D
## Loads the selected game and displays its field.

@export_category("Board")
@export var tile_scene: PackedScene
@export var pawn_scene: PackedScene

var _pawns: Dictionary[String, Pawn] = {}
var _step: float

@onready var _curve: Curve3D = $Path3D.curve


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

	_step = _curve.get_baked_length() / GameState.board.step_count
	for entry in GameState.board.tiles:
		var tile: TileView = tile_scene.instantiate()
		tile.kind = entry.kind
		tile.position = _curve.sample_baked(_step * entry.position)
		%Tiles.add_child(tile)

	GameState.player_updated.connect(_on_player_updated)
	for entry in players.data.players:
		GameState.upsert_player(Player.new(entry))

	UI.hide_loading()
	show()


## Reserved for leaving the game.
func close() -> void:
	pass


func _on_player_updated(previous: Player, current: Player) -> void:
	if previous == null:
		var pawn: Pawn = pawn_scene.instantiate()
		pawn.player_id = current.id
		pawn.place_on_path(_curve, _step, current.position)
		_pawns[current.id] = pawn
		%Pawns.add_child(pawn)
	elif previous.position != current.position:
		_pawns[current.id].move_to(current.position)
