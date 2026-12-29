class_name GameScreen
extends Node3D
## This screen makes the field for the selected game.
## When the position of a player changes, the screen moves the pawn along the road.

const MAX_USER_IDS_PER_REQUEST := 100
const TILE_RADIUS := 0.9
const TILE_HEIGHT := 0.22
const PAWN_RADIUS_WITH_GAP := 0.44
const PAWN_VIEW_RADIUS := 1.25
const PAWN_HEAD_HEIGHT := 1.34
const LAYOUT_DURATION := 0.2
const COIN_DURATION := 0.5
const COIN_HEIGHT_ABOVE_PAWN := 2.4
const ITEM_RECEIVE_DURATION := 0.5

@export_category("Board")
@export var path: Path3D
@export var tile_scene: PackedScene
@export var pawn_follower_scene: PackedScene
@export var coin_scene: PackedScene

@export_category("Items")
@export var magnet_scene: PackedScene

@export_category("UI")
@export var game_ui: CanvasLayer
@export var join_code_label: Label
@export var start_button: Button
@export var turn_label: Label
@export var turn_buttons: VBoxContainer
@export var roll_button: Button
@export var inventory_button: Button

@export_category("Movement")
## This value gives the time in seconds for one step.
@export var seconds_per_step := 0.3

var _my_player_id: String
var _pawn_followers: Dictionary[String, PawnFollower] = {}
var _animations: Array[Callable] = []


# gdlint: disable=max-returns
## After the Realtime subscription starts, the screen requests the data for the selected game.
## The screen applies the events in the queue before it makes the pawns.
## If there is a request error or the player for this user is missing, the client shows an alert.
## Then the process stops with status 1.
func open(game_id: String) -> void:
	UI.show_loading()
	_my_player_id = ""

	var pending_events: Array[Callable] = []
	var queue_event := func(topic: String, event: String, payload: Dictionary) -> void:
		pending_events.append(_on_broadcast_received.bind(topic, event, payload))

	Supabase.realtime.broadcast_received.connect(queue_event)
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

	var user_ids: Array[String] = []
	for entry in players.data.players:
		user_ids.append(entry.userId)
		if entry.userId == Supabase.auth.session.user.id:
			_my_player_id = entry.id

	if _my_player_id.is_empty():
		ProcessHelpers.fatal("GAME_LOAD_FAILED")
		return

	var users: Array[User] = []
	for start in range(0, user_ids.size(), MAX_USER_IDS_PER_REQUEST):
		var batch := user_ids.slice(start, start + MAX_USER_IDS_PER_REQUEST)
		var result := await Supabase.functions.invoke("list-users-by-ids", {"userIds": batch})
		if result.error != null:
			ProcessHelpers.fatal("GAME_LOAD_FAILED")
			return
		for entry in result.data.users:
			users.append(User.new(entry))

	var board := await Supabase.functions.invoke("get-board", {"boardId": game.data.game.boardId})
	if board.error != null:
		ProcessHelpers.fatal("GAME_LOAD_FAILED")
		return

	var items := await Supabase.functions.invoke("list-items")
	if items.error != null:
		ProcessHelpers.fatal("GAME_LOAD_FAILED")
		return

	var inventory := await Supabase.functions.invoke("list-my-inventory", {"gameId": game_id})
	if inventory.error != null:
		ProcessHelpers.fatal("GAME_LOAD_FAILED")
		return

	GameState.clear()
	for user in users:
		GameState.upsert_user(user)

	for entry in items.data.items:
		GameState.upsert_item(Item.new(entry))

	for entry in inventory.data.inventory:
		GameState.upsert_inventory_item(InventoryItem.new(entry))

	GameState.update_game(Game.new(game.data.game))
	GameState.update_board(Board.new(board.data.board))
	for entry in players.data.players:
		GameState.upsert_player(Player.new(entry))

	Supabase.realtime.broadcast_received.disconnect(queue_event)
	for pending_event in pending_events:
		pending_event.call()
	Supabase.realtime.broadcast_received.connect(_on_broadcast_received)

	_build_board(GameState.board)
	for player: Player in GameState.players.values():
		_create_pawn(player)
	GameState.player_updated.connect(_on_player_updated)

	var player_id := _turn_player_id(GameState.game.turn_number)
	_update_turn_ui(player_id)
	_pawn_followers[player_id].camera.make_current()
	GameState.game_updated.connect(_on_game_updated)

	game_ui.visible = GameState.game.finished_at.is_empty()
	UI.hide_loading()
	show()


# gdlint: enable=max-returns
## This method has no effect.
func close() -> void:
	pass


func _send_game_request(function_name: String, error_message: String) -> void:
	UI.show_loading()
	var result := await Supabase.functions.invoke(function_name, {"gameId": GameState.game.id})
	UI.hide_loading()
	if result.error != null:
		UI.show_error(error_message)


func _open_inventory() -> void:
	UI.show_inventory()


func _open_shop() -> void:
	UI.show_shop()


func _build_board(board: Board) -> void:
	var curve := Curve3D.new()
	for point in board.curve:
		curve.add_point(point.position, point.in_handle, point.out_handle)
	path.curve = curve

	for index in board.tiles.size():
		var tile: TileView = tile_scene.instantiate()
		tile.kind = board.tiles[index].kind
		var follower := PathFollow3D.new()
		follower.loop = false
		follower.add_child(tile)
		_place_on_path(follower, index + 1)


func _on_broadcast_received(_topic: String, event: String, payload: Dictionary) -> void:
	match event:
		"player.created":
			if payload.player.id not in GameState.players:
				GameState.upsert_player(Player.new(payload.player))
		"player.updated":
			GameState.upsert_player(Player.new(payload.player))
		"game.updated":
			GameState.update_game(Game.new(payload.game))
		"inventory.added":
			var entry: Dictionary = payload.inventoryItem
			if entry.playerId == _my_player_id:
				GameState.upsert_inventory_item(InventoryItem.new(entry))

			var follower: PawnFollower = _pawn_followers.get(entry.playerId)
			var item: Item = GameState.items.get(entry.itemId)
			if follower == null or item == null:
				return

			var scene := _get_item_scene(item.kind)
			if scene != null:
				_queue_animation(_receive_item.bind(follower.pawn, scene))
		"inventory.removed":
			if payload.playerId == _my_player_id:
				GameState.remove_inventory_item(payload.inventoryItemId)

			var follower: PawnFollower = _pawn_followers.get(payload.playerId)
			var item: Item = GameState.items.get(payload.get("itemId", ""))
			if follower == null or item == null:
				return

			var scene := _get_item_scene(item.kind)
			if scene != null:
				_queue_animation(_show_item.bind(follower.pawn, scene))


func _get_item_scene(kind: String) -> PackedScene:
	match kind:
		"magnet":
			return magnet_scene
		_:
			return null


func _turn_player_id(turn_number: int) -> String:
	var player_ids := GameState.players.keys()
	return player_ids[turn_number % player_ids.size()]


func _update_turn_ui(player_id: String) -> void:
	var waiting := GameState.game.started_at.is_empty()
	join_code_label.visible = waiting
	start_button.visible = waiting and GameState.game.created_by == Supabase.auth.session.user.id
	turn_buttons.visible = not waiting
	if waiting:
		join_code_label.text = tr("GAME_JOIN_CODE") % GameState.game.join_code
		turn_label.visible = not start_button.visible
		turn_label.text = "GAME_WAITING"
		return

	var is_my_turn := player_id == _my_player_id
	var finished := not GameState.game.finished_at.is_empty()
	turn_label.visible = not finished
	turn_label.text = "GAME_YOUR_TURN" if is_my_turn else "GAME_OTHER_TURN"
	_set_turn_buttons_disabled(finished or not is_my_turn)


func _set_turn_buttons_disabled(disabled: bool) -> void:
	roll_button.disabled = disabled
	inventory_button.disabled = disabled


func _on_game_updated(previous: Game, current: Game) -> void:
	var player_id := _turn_player_id(current.turn_number)
	_update_turn_ui(player_id)
	if previous.turn_number != current.turn_number:
		var camera := _pawn_followers[player_id].camera
		_queue_animation(CameraUtils.transition_to.bind(camera))


func _on_player_updated(previous: Player, current: Player) -> void:
	if previous == null:
		_create_pawn(current, create_tween().set_parallel(true))
		return

	var follower := _pawn_followers[current.id]
	if previous.position != current.position:
		_queue_animation(_move_pawn.bind(follower, previous.position, current.position))
	if previous.coins != current.coins:
		_queue_animation(_animate_coin.bind(follower, current.coins > previous.coins))


func _queue_animation(animation: Callable) -> void:
	_animations.append(animation)
	if _animations.size() > 1:
		return

	while not _animations.is_empty():
		await _animations[0].call()
		_animations.pop_front()


func _create_pawn(player: Player, tween: Tween = null) -> void:
	var follower: PawnFollower = pawn_follower_scene.instantiate()
	follower.pawn.player_id = player.id
	follower.board_position = player.position
	_place_on_path(follower, player.position)
	_pawn_followers[player.id] = follower
	_arrange_pawns(player.position, tween)


func _arrange_pawns(board_position: int, tween: Tween, arriving: PawnFollower = null) -> void:
	var pawns: Array[Pawn] = []
	var yaw := 0.0
	for follower: PawnFollower in _pawn_followers.values():
		if follower.board_position == board_position:
			pawns.append(follower.pawn)
			if follower != arriving:
				yaw = follower.rotation.y

	var count := pawns.size()
	var radius := 0.0
	var factor := 1.0
	if count > 1:
		var clearance := PAWN_RADIUS_WITH_GAP if count == 2 else PAWN_VIEW_RADIUS
		var spacing := clearance / sin(PI / count)
		factor = minf(1.0, TILE_RADIUS / (spacing + PAWN_RADIUS_WITH_GAP))
		radius = TILE_RADIUS - PAWN_RADIUS_WITH_GAP * factor

	var phase := PI / (2.0 * count) if count > 2 else 0.0
	for index in count:
		var angle := TAU * index / count + phase - yaw
		var offset := Vector3.RIGHT.rotated(Vector3.UP, angle) * radius
		offset.y = TILE_HEIGHT * (1.0 - factor)
		var pawn := pawns[index]
		if tween == null:
			pawn.position = offset
			pawn.scale = Vector3.ONE * factor
		else:
			tween.tween_property(pawn, "position", offset, LAYOUT_DURATION)
			tween.tween_property(pawn, "scale", Vector3.ONE * factor, LAYOUT_DURATION)


func _receive_item(pawn: Pawn, scene: PackedScene) -> void:
	var model: Node3D = scene.instantiate()
	add_child(model)
	model.global_position = pawn.global_position + Vector3.UP * 2.0
	var inside := pawn.to_global(Vector3.UP * PAWN_HEAD_HEIGHT)
	var tween := create_tween().set_parallel(true)
	tween.tween_property(model, "global_position", inside, ITEM_RECEIVE_DURATION)
	tween.tween_property(model, "scale", Vector3.ZERO, ITEM_RECEIVE_DURATION)
	await tween.finished
	model.queue_free()


func _show_item(pawn: Pawn, scene: PackedScene) -> void:
	var model: Node3D = scene.instantiate()
	add_child(model)
	model.global_position = pawn.global_position + Vector3.UP * 2.0
	model.scale = Vector3.ZERO
	var tween := create_tween()
	tween.tween_property(model, "scale", Vector3.ONE, 0.3)
	tween.tween_interval(0.7)
	tween.tween_property(model, "scale", Vector3.ZERO, 0.3)
	await tween.finished
	model.queue_free()


func _move_pawn(follower: PawnFollower, start: int, target: int) -> void:
	var duration := absi(target - start) * seconds_per_step
	var ratio := float(target) / (GameState.board.tiles.size() + 1)
	follower.pawn.walk()
	var tween := create_tween().set_parallel(true)
	follower.board_position = target
	_arrange_pawns(start, tween)
	_arrange_pawns(target, tween, follower)
	tween.tween_property(follower, "progress_ratio", ratio, duration)
	await tween.finished
	follower.pawn.idle()


func _animate_coin(follower: PawnFollower, gained: bool) -> void:
	var previous_camera := get_viewport().get_camera_3d()
	await CameraUtils.transition_to(follower.camera)

	var inside := follower.pawn.to_global(Vector3.UP * PAWN_HEAD_HEIGHT)
	var above := follower.pawn.global_position + Vector3.UP * COIN_HEIGHT_ABOVE_PAWN
	var coin: Node3D = coin_scene.instantiate()
	add_child(coin)
	coin.global_position = above if gained else inside
	coin.rotation.x = PI / 2.0

	var tween := create_tween().set_parallel(true)
	tween.tween_property(coin, "global_position", inside if gained else above, COIN_DURATION)
	tween.tween_property(coin, "rotation:y", TAU, COIN_DURATION)
	await tween.finished
	coin.queue_free()
	await CameraUtils.transition_to(previous_camera)


func _place_on_path(follower: PathFollow3D, board_position: int) -> void:
	path.add_child(follower)
	follower.progress_ratio = float(board_position) / (GameState.board.tiles.size() + 1)
