class_name GameScreen
extends Node3D
## Loads the selected game and displays its field.

@export_category("Board")
@export var tile_scene: PackedScene
@export var pawn_scene: PackedScene

@export_category("Movement")
@export var seconds_per_step := 0.3

var _pawn_followers: Dictionary[String, PathFollow3D] = {}

@onready var _path: Path3D = $Path3D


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

	for entry in GameState.board.tiles:
		var tile: TileView = tile_scene.instantiate()
		tile.kind = entry.kind
		_place_on_path(tile, entry.position)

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
		_move_pawn(_pawn_followers[current.id], previous.position, current.position)


func _create_pawn(player: Player) -> void:
	var pawn: Pawn = pawn_scene.instantiate()
	pawn.player_id = player.id
	_pawn_followers[player.id] = _place_on_path(pawn, player.position)


func _move_pawn(follower: PathFollow3D, start: int, target: int) -> void:
	var duration := absi(target - start) * seconds_per_step
	create_tween().tween_property(follower, "progress_ratio", _progress_ratio(target), duration)


func _place_on_path(model: Node3D, board_position: int) -> PathFollow3D:
	var follower := PathFollow3D.new()
	follower.rotation_mode = PathFollow3D.ROTATION_NONE
	follower.cubic_interp = false
	follower.loop = false
	_path.add_child(follower)
	follower.progress_ratio = _progress_ratio(board_position)
	follower.add_child(model)
	return follower


func _progress_ratio(board_position: int) -> float:
	return float(board_position) / GameState.board.step_count
