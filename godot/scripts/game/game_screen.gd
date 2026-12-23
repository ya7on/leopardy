class_name GameScreen
extends Node3D
## Loads the selected game and displays its field.

@export_category("Board")
@export var tile_scene: PackedScene
@export var pawn_scene: PackedScene

@export_category("Movement")
@export var seconds_per_step := 0.3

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
		_create_pawn(current)
	elif previous.position != current.position:
		_move_pawn(_pawns[current.id], previous.position, current.position)


func _create_pawn(player: Player) -> void:
	var pawn: Pawn = pawn_scene.instantiate()
	pawn.player_id = player.id
	pawn.position = _curve.sample_baked(_step * player.position)
	_pawns[player.id] = pawn
	%Pawns.add_child(pawn)


func _move_pawn(pawn: Pawn, start: int, target: int) -> void:
	var duration := absi(target - start) * seconds_per_step
	var update_position := func(distance: float) -> void:
		pawn.position = _curve.sample_baked(distance)
	create_tween().tween_method(update_position, _step * start, _step * target, duration)
