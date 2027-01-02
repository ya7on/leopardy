class_name GameScreen
extends Node3D
## This screen makes the field for the selected game.
## When the position of a player changes, the screen moves the pawn along the road.

## The screen emits this signal when the player returns to the game list.
signal exited
## The signal gives the ID of a new game or a game to load again.
signal game_selected(game_id: String)

const MAX_USER_IDS_PER_REQUEST := 100
const PAWN_LAYOUTS := [
	[],
	[4],
	[3, 5],
	[1, 6, 8],
	[0, 2, 6, 8],
	[0, 2, 4, 6, 8],
	[0, 2, 3, 5, 6, 8],
	[0, 2, 3, 4, 5, 6, 8],
	[0, 1, 2, 3, 5, 6, 7, 8],
	[0, 1, 2, 3, 4, 5, 6, 7, 8],
]

@export_category("Board")
@export var island: BoardSurface
@export var path: Path3D
@export var tile_scene: PackedScene
@export var pawn_follower_scene: PackedScene
@export var effects: BoardEffects

@export_category("UI")
@export var hud: GameHud
@export var target_camera: BoardCamera
@export var overview: BoardCamera
@export var timeout: Timer

@export_category("Movement")
## This value gives the time in seconds for one step.
@export var seconds_per_step := 0.3

var _map := true
var _request_pending := false
var _mover := ""
var _buffering := true
var _pending_events: Array[Callable] = []
var _my_player_id: String
var _pawn_followers: Dictionary[String, PawnFollower] = {}
var _animations: Array[Callable] = []


# gdlint: disable=max-returns
## After the Realtime subscription starts, the screen requests the data for the selected game.
## The screen applies the events in the queue before it makes the pawns.
## If the request fails, the client opens the game list.
func open(game_id: String) -> void:
	UI.show_loading()
	Supabase.realtime.broadcast_received.connect(_receive)
	Supabase.realtime.start(["game:" + game_id])
	timeout.start()
	await Supabase.realtime.subscribed
	timeout.stop()
	Supabase.realtime.subscribed.connect(_reload)

	var game := await Supabase.functions.invoke("get-game", {"gameId": game_id})
	if game.error != null:
		_load_failed()
		return

	var players := await Supabase.functions.invoke("list-players", {"gameId": game_id})
	if players.error != null:
		_load_failed()
		return

	var user_ids: Array[String] = []
	for entry in players.data.players:
		user_ids.append(entry.userId)
		if entry.userId == Supabase.auth.session.user.id:
			_my_player_id = entry.id

	if _my_player_id.is_empty():
		_load_failed()
		return

	var users: Array[User] = []
	for start in range(0, user_ids.size(), MAX_USER_IDS_PER_REQUEST):
		var batch := user_ids.slice(start, start + MAX_USER_IDS_PER_REQUEST)
		var result := await Supabase.functions.invoke("list-users-by-ids", {"userIds": batch})
		if result.error != null:
			_load_failed()
			return
		for entry in result.data.users:
			users.append(User.new(entry))

	var board := await Supabase.functions.invoke("get-board", {"boardId": game.data.game.boardId})
	if board.error != null:
		_load_failed()
		return

	var items := await Supabase.functions.invoke("list-items")
	if items.error != null:
		_load_failed()
		return

	var inventory := await Supabase.functions.invoke("list-my-inventory", {"gameId": game_id})
	if inventory.error != null:
		_load_failed()
		return

	var effect_list := await Supabase.functions.invoke("list-effects", {"gameId": game_id})
	if effect_list.error != null:
		_load_failed()
		return

	GameState.clear()
	for entry in effect_list.data.effects:
		GameState.upsert_effect(PlayerEffect.new(entry))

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

	_flush_events()
	_build_board(GameState.board)
	for player: Player in GameState.players.values():
		_create_pawn(player)
	GameState.player_updated.connect(_on_player_updated)
	GameState.user_updated.connect(_on_user_updated)

	GameState.game_updated.connect(_on_game_updated)
	GameState.effects_updated.connect(_update_effects)
	_map = _use_overview(GameState.game)
	hud.set_view(_map)
	_current_camera().make_current()
	_update_effects()
	hud.open(_my_player_id)
	if GameState.game.state.type == "finished":
		hud.finish()
	UI.hide_loading()


# gdlint: enable=max-returns
## The screen stops the subscription before the next screen opens.
func close() -> void:
	UI.close_game_popup()
	Supabase.realtime.stop()
	Supabase.realtime.broadcast_received.disconnect(_receive)
	if Supabase.realtime.subscribed.is_connected(_reload):
		Supabase.realtime.subscribed.disconnect(_reload)
	GameState.clear()
	queue_free()


func _load_failed() -> void:
	UI.hide_loading()
	UI.show_error("GAME_LOAD_FAILED")
	exited.emit()


func _exit() -> void:
	if not _request_pending:
		exited.emit()


func _replay() -> void:
	var body := {"boardId": GameState.game.board_id}
	UI.show_loading()
	var result := await Supabase.functions.invoke("create-game", body)
	UI.hide_loading()
	if result.error:
		UI.show_error("GAMES_CREATE_FAILED")
	else:
		game_selected.emit(result.data.game.id)


func _reload(_topic: String) -> void:
	if not hud.visible:
		_load_failed()
		return
	game_selected.emit(GameState.game.id)


func _receive(topic: String, event: String, payload: Dictionary) -> void:
	if _buffering:
		_pending_events.append(_on_broadcast_received.bind(topic, event, payload))
	else:
		_on_broadcast_received(topic, event, payload)


func _flush_events() -> void:
	_buffering = false
	for pending in _pending_events:
		pending.call()
	_pending_events.clear()


func _send_game_request(action: String, body: Dictionary, error: String) -> void:
	if _request_pending or not _animations.is_empty():
		return
	var before := GameState.game
	_request_pending = true
	hud.set_busy(true)
	var rolling := action == "roll-dice"
	_buffering = rolling
	if rolling:
		hud.flash(tr("GAME_PENDING"))
	var result := await Supabase.functions.invoke(action, body)
	if result.error != null:
		UI.show_error(error)
	elif rolling:
		var effect := GameState.dice_effect(_my_player_id)
		await effects.roll(_pawn_followers[_my_player_id], int(result.data.value), effect)
	_flush_events()
	if result.error == null and GameState.game == before:
		await get_tree().create_timer(1.5).timeout
		if GameState.game == before:
			game_selected.emit(before.id)
			return
	_request_pending = false
	hud.set_busy(not _animations.is_empty())


func _build_board(board: Board) -> void:
	var curve := Curve3D.new()
	for point in board.curve:
		curve.add_point(point.position, point.in_handle, point.out_handle)
	path.curve = curve
	var bounds := island.fit(curve)
	overview.frame(bounds)
	target_camera.frame(bounds)

	for index in board.tiles.size():
		var tile: TileView = tile_scene.instantiate()
		tile.tile = board.tiles[index]
		var follower := PathFollow3D.new()
		follower.loop = false
		follower.rotation_mode = PathFollow3D.ROTATION_NONE
		follower.add_child(tile)
		_place_on_path(follower, index + 1)

	for step in board.tiles.size() + 1:
		var marker := Label3D.new()
		marker.text = "›"
		marker.font_size = 72
		marker.pixel_size = 0.007
		marker.modulate = Color("#8e4926")
		marker.outline_size = 0
		var distance := curve.get_baked_length() * (step + 0.5) / (board.tiles.size() + 1)
		var point := curve.sample_baked(distance)
		var heading := curve.sample_baked(distance + 0.05) - point
		marker.position = point + Vector3.UP * 0.064
		marker.rotation = Vector3(-PI / 2, atan2(-heading.z, heading.x), 0)
		path.add_child(marker)


func _on_broadcast_received(_topic: String, event: String, payload: Dictionary) -> void:
	match event:
		"player.created":
			if payload.player.id not in GameState.players:
				var player := Player.new(payload.player)
				GameState.upsert_player(player)
				if player.user_id not in GameState.users:
					_load_user(player.user_id)
		"player.updated":
			GameState.upsert_player(Player.new(payload.player))
		"game.updated":
			GameState.update_game(Game.new(payload.game))
		"effect.applied", "effect.updated":
			GameState.upsert_effect(PlayerEffect.new(payload.effect))
			if hud.visible and event == "effect.applied" and _mover.is_empty():
				hud.record(payload.effect.playerId, tr(EffectToken.label_for(payload.effect.kind)))
		"effect.removed":
			GameState.remove_effect(payload.playerId, payload.kind)
		"inventory.added":
			var entry: Dictionary = payload.inventoryItem
			if entry.playerId == _my_player_id:
				GameState.upsert_inventory_item(InventoryItem.new(entry))

			var follower: PawnFollower = _pawn_followers.get(entry.playerId)
			var item: Item = GameState.items.get(entry.itemId)
			if follower == null or item == null:
				return

			var scene := effects.item_scene(item.kind)
			if scene != null:
				hud.record(entry.playerId, tr("LOG_RECEIVED") % tr("ITEM_" + item.kind.to_upper()))
				_queue_animation(
					effects.receive_item.bind(follower.pawn, scene, _mover == entry.playerId)
				)
		"inventory.removed":
			if payload.playerId == _my_player_id:
				GameState.remove_inventory_item(payload.inventoryItemId)

			var follower: PawnFollower = _pawn_followers.get(payload.playerId)
			var item: Item = GameState.items.get(payload.get("itemId", ""))
			if follower == null or item == null:
				return

			var scene := effects.item_scene(item.kind)
			if scene != null:
				hud.record(payload.playerId, tr("LOG_USED") % tr("ITEM_" + item.kind.to_upper()))
				_queue_animation(effects.use_item.bind(follower.pawn, scene))


func _load_user(user_id: String) -> void:
	var result := await Supabase.functions.invoke("list-users-by-ids", {"userIds": [user_id]})
	if result.error != null:
		return
	for entry in result.data.users:
		GameState.upsert_user(User.new(entry))


func _camera_player_id(game: Game) -> String:
	if game.state.type == "lobby":
		return GameState.players.keys()[0]
	if game.state.type == "finished":
		return game.state.winnerId
	return game.state.playerId


func _use_overview(game: Game) -> bool:
	return (
		game.state.type == "lobby"
		or (game.state.type == "player_turn" and game.state.playerId != _my_player_id)
	)


func _current_camera() -> Camera3D:
	if _map:
		return overview
	var follower := _pawn_followers[_camera_player_id(GameState.game)]
	if GameState.game.state.get("playerId") == _my_player_id:
		return follower.portrait
	return follower.camera


func _on_inventory_opened(popup: InventoryPopup) -> void:
	popup.targeting.connect(_target.bind(popup))


func _target(active: bool, popup: InventoryPopup) -> void:
	hud.set_view(_map, active)
	if active:
		popup.player_selection_view.mark_pawns(popup.pins, _pawn_followers)
	_queue_animation(CameraUtils.transition_to.bind(target_camera if active else _current_camera()))


func _toggle_map() -> void:
	_map = not _map
	hud.set_view(_map)
	_queue_animation(CameraUtils.transition_to.bind(_current_camera()))


func _update_effects() -> void:
	for id: String in _pawn_followers:
		var follower := _pawn_followers[id]
		var token := follower.token
		var effect := GameState.dice_effect(id)
		if token.kind == effect:
			continue
		token.kind = effect
		if not hud.visible:
			token.display(effect)
			token.visible = not effect.is_empty()
		elif effect.is_empty():
			_queue_animation(token.dismiss)
		else:
			_queue_animation(_apply_token.bind(follower, effect, not _mover.is_empty()))


func _apply_token(follower: PawnFollower, effect: String, collective: bool) -> void:
	var camera := get_viewport().get_camera_3d()
	follower.token.display(effect)
	if collective:
		follower.token.show()
		return
	if camera != overview and camera != follower.portrait:
		await CameraUtils.transition_to(overview)
	hud.flash(
		GameState.player_name(follower.pawn.player_id) + "  ·  " + tr(EffectToken.label_for(effect))
	)
	await follower.token.arrive()
	if overview.current and camera != overview:
		await CameraUtils.transition_to(camera)


func _on_game_updated(previous: Game, current: Game) -> void:
	if previous.state.type == "player_turn" and _mover.is_empty():
		hud.record(previous.state.playerId, tr("LOG_SKIP"))
	_mover = ""
	UI.close_game_popup()
	hud.set_turn()
	_update_effects()
	_map = _use_overview(current)
	hud.set_view(_map)
	_queue_animation(CameraUtils.transition_to.bind(_current_camera()))
	if current.state.type == "finished":
		_queue_animation(_finish)
	elif current.state.get("playerId") == _my_player_id:
		_queue_animation(_pawn_followers[_my_player_id].greet)


func _finish() -> void:
	_update_effects()
	var winner := _pawn_followers[GameState.game.state.winnerId].pawn
	var celebrate := create_tween().set_parallel(true)
	for index in 10:
		var angle := TAU * index / 10
		var coin: Node3D = effects.coin_scene.instantiate()
		add_child(coin)
		coin.rotation.x = PI / 2
		coin.global_position = winner.global_position + Vector3.UP * 0.5
		var offset := Vector3(cos(angle), 0, sin(angle)) * 1.6 + Vector3.UP * 1.45
		(
			celebrate
			. tween_property(coin, "global_position", coin.global_position + offset, 0.65)
			. set_trans(Tween.TRANS_QUAD)
			. set_ease(Tween.EASE_OUT)
		)
		celebrate.tween_property(coin, "rotation:y", TAU, 0.75)
		celebrate.tween_property(coin, "scale", Vector3.ZERO, 0.26).set_delay(0.56)
		celebrate.tween_callback(coin.queue_free).set_delay(0.83)
	await celebrate.finished
	hud.finish()


func _on_player_updated(previous: Player, current: Player) -> void:
	if previous == null:
		_create_pawn(current)
		return

	var follower := _pawn_followers[current.id]
	if previous.position != current.position:
		if _mover == current.id:
			_queue_animation(_teleport.bind(follower, current.position))
		else:
			_mover = current.id
			var movement := tr("GAME_MOVED") % (current.position - previous.position)
			var loss := mini(5, previous.coins)
			hud.record(current.id, movement + "  ·  " + _landing(current.position, loss))
			_queue_animation(_move_pawn.bind(follower, current.position, loss))
	if previous.coins != current.coins:
		if _mover != current.id and previous.position == current.position:
			var sign_text := "+" if current.coins > previous.coins else "−"
			hud.record(
				current.id, sign_text + tr("GAME_COINS") % absi(current.coins - previous.coins)
			)
		_queue_animation(
			effects.move_coins.bind(
				follower.pawn, previous.coins, current.coins, current.id == _my_player_id
			)
		)


func _on_user_updated(_previous: User, current: User) -> void:
	for player: Player in GameState.players.values():
		if player.user_id == current.id:
			_pawn_followers[player.id].pawn.set_player_name(current.display_name)
			return


func _queue_animation(animation: Callable) -> void:
	_animations.append(animation)
	if _animations.size() > 1:
		return

	hud.set_busy(true)
	while not _animations.is_empty():
		await _animations[0].call()
		_animations.pop_front()
	hud.set_busy(_request_pending)


func _create_pawn(player: Player) -> void:
	var follower: PawnFollower = pawn_follower_scene.instantiate()
	follower.pawn.player_id = player.id
	follower.board_position = player.position
	follower.pawn.set_player_name(GameState.player_name(player.id))
	_place_on_path(follower, player.position)
	_pawn_followers[player.id] = follower
	hud.add_player(follower)
	follower.pawn.set_coins(player.coins)
	_arrange_pawns(player.position)


func _arrange_pawns(board_position: int) -> void:
	var followers: Array[PawnFollower] = []
	for follower: PawnFollower in _pawn_followers.values():
		if follower.board_position == board_position:
			followers.append(follower)

	var count := mini(followers.size(), PAWN_LAYOUTS.size() - 1)
	var slots: Array = PAWN_LAYOUTS[count]
	var curve := path.curve
	var finish := GameState.board.tiles.size() + 1
	var distance := curve.get_baked_length() / finish
	var direction := (
		curve.sample_baked(mini(board_position + 1, finish) * distance)
		- curve.sample_baked(mini(board_position, finish - 1) * distance)
	)
	for index in followers.size():
		followers[index].place(slots[index % slots.size()])
		followers[index].frame(direction, followers.size() > 1)


func _move_pawn(follower: PawnFollower, target: int, loss: int) -> void:
	var start := follower.board_position
	var finish := GameState.board.tiles.size() + 1
	await follower.token.dismiss()
	var follow := follower.pawn.player_id == _my_player_id or follower.camera.current
	if follow:
		await follower.follow()
	else:
		hud.flash(tr("GAME_MOVED") % (target - start))
	follower.pawn.walk()
	var tween := create_tween()
	for step in range(start + 1, target + 1):
		tween.tween_callback(follower.count_steps.bind(target - step + 1))
		var ratio := float(step) / finish
		tween.tween_property(follower, "progress_ratio", ratio, seconds_per_step)
		var hop := tween.parallel().tween_property(
			follower.pawn, "position:y", 0.59, seconds_per_step / 2
		)
		hop.set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		var land := tween.parallel().tween_property(
			follower.pawn, "position:y", PawnFollower.TILE_HEIGHT, seconds_per_step / 2
		)
		land.set_delay(seconds_per_step / 2).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	await tween.finished
	follower.count_steps(0)
	follower.pawn.idle()
	follower.board_position = target
	_arrange_pawns(start)
	_arrange_pawns(target)
	if target < finish:
		if follow:
			await CameraUtils.transition_to(follower.portrait)
		hud.flash(_landing(target, loss))
		var landing := GameState.board.tiles[target - 1]
		if (
			landing.kind == "curse"
			and GameState.dice_effect(follower.pawn.player_id) == "cursed_dice"
		):
			follower.token.display("cursed_dice")
			await follower.token.arrive()
		if landing.kind == "penalty":
			var shake := follower.pawn.create_tween()
			for tilt in [-0.18, 0.14, -0.08, 0.0]:
				shake.tween_property(follower.pawn, "rotation:z", tilt, 0.07)
			await shake.finished


func _teleport(follower: PawnFollower, target: int) -> void:
	var start := follower.board_position
	var size := follower.pawn.scale
	var tween := create_tween()
	tween.tween_property(follower.pawn, "scale", size * 0.01, 0.18)
	await tween.finished
	follower.progress_ratio = float(target) / (GameState.board.tiles.size() + 1)
	follower.board_position = target
	_arrange_pawns(start)
	_arrange_pawns(target)
	var appear := create_tween().set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	appear.tween_property(follower.pawn, "scale", size, 0.27)
	await appear.finished


func _landing(target: int, loss: int) -> String:
	if target > GameState.board.tiles.size():
		return tr("STATUS_FINISHED")
	var tile := GameState.board.tiles[target - 1]
	match tile.kind:
		"portal":
			return tr("GAME_PORTAL") % tile.destination
		"curse":
			return tr("GAME_CURSE_ALL")
		"gift":
			return tr("GAME_GIFT")
		"penalty":
			return tr("GAME_LOSS") % loss if loss > 0 else tr("GAME_NO_COINS")
		_:
			return tr("GAME_GAIN")


func _place_on_path(follower: PathFollow3D, board_position: int) -> void:
	path.add_child(follower)
	follower.progress_ratio = float(board_position) / (GameState.board.tiles.size() + 1)
