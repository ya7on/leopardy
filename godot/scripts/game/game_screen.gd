class_name GameScreen
extends Node3D
## This screen loads the selected game and shows the field.
## When the position of a player changes, the screen moves the pawn along the road.

@export_category("Board")
@export var tile_scene: PackedScene
@export var pawn_scene: PackedScene

@export_category("Movement")
## This value gives the time in seconds for one step.
@export var seconds_per_step := 0.3

var _pawn_followers: Dictionary[String, PathFollow3D] = {}

@onready var _path: Path3D = $Path3D


## The screen waits for the Realtime subscription before it requests the game, players and board.
## The screen uses [code]GameState.player_updated[/code] to make one pawn for each player.
## If a request returns an error, the client shows an alert. Then the process stops with status 1.
func open(game_id: String) -> void:
	UI.show_loading()
	Supabase.realtime.start(["game:" + game_id])
	await Supabase.realtime.subscribed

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

	Supabase.realtime.broadcast_received.connect(_on_broadcast_received)
	UI.hide_loading()
	show()


## This method has no effect.
func close() -> void:
	pass


func _on_broadcast_received(topic: String, event: String, payload: Dictionary) -> void:
	if topic != "game:" + GameState.game.id or event != "player.updated":
		return

	var data: Variant = payload.get("player")
	if not data is Dictionary or not data.get("id") is String or data.id.is_empty():
		return
	if not data.get("userId") is String or data.userId.is_empty():
		return
	if not _is_valid_count(data.get("position")) or not _is_valid_count(data.get("coins")):
		return
	if data.position > GameState.board.step_count:
		return
	GameState.upsert_player(Player.new(data))


func _is_valid_count(value: Variant) -> bool:
	return (value is float or value is int) and value >= 0 and value == int(value)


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
	var ratio := float(target) / GameState.board.step_count
	create_tween().tween_property(follower, "progress_ratio", ratio, duration)


func _place_on_path(model: Node3D, board_position: int) -> PathFollow3D:
	var follower := PathFollow3D.new()
	follower.loop = false
	_path.add_child(follower)
	follower.progress_ratio = float(board_position) / GameState.board.step_count
	follower.add_child(model)
	return follower
