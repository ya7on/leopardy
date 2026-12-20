class_name GameState
extends RefCounted
## Owns player data for the selected game across Realtime reconnects.

## The full roster is ready for immediate placement.
signal players_loaded
## A broadcast replaced one player. The previous value is null for a new player.
signal player_updated(player: Player, previous: Player)
## A zero change sets the local balance silently on first load or resync.
signal balance_updated(player: Player, change: int)
## The last roll in UTC seconds, zero for no rolls or -1 while unavailable.
signal roll_status_changed(timestamp: int)
## A new inventory copy belongs to the signed-in player in this game.
signal item_added(player_id: String, kind: String)
## An inventory request can finish before the initial item catalog request.
signal catalog_request_finished

var players: Dictionary[String, Player] = {}
var my_player_id: String

var _game_id: String
var _user_topic: String
var _last_roll_at := -1
var _finished := false
var _game_checked := false
var _snapshot_version := 0
var _item_kinds: Dictionary[String, String] = {}
var _loading_items := false
var _pending_items: Array[Dictionary] = []
var _seen_items: Dictionary[String, bool] = {}
var _functions: SupabaseFunctions
var _loading := false
var _reload := false
var _balance_synced := false


func _init(game_id: String, functions: SupabaseFunctions, user_topic: String) -> void:
	_game_id = game_id
	_functions = functions
	_user_topic = user_topic


## Refreshes each topic's snapshot after joining, including on reconnect.
func on_subscribed(topic: String) -> void:
	if topic == _user_topic:
		_load_my_player()
		_load_items()
		return
	if topic != "game:" + _game_id:
		return
	_load_game()
	_load_players()


## Submit one roll. A failed response may still represent a committed move.
func roll(finish: int) -> Dictionary:
	var previous_roll := _last_roll_at
	var result := await _functions.invoke("daily-roll", {"gameId": _game_id})
	_snapshot_version += 1
	if result.error != null or not _valid_roll(result.data, finish):
		_game_checked = false
		_last_roll_at = -1
		_emit_roll_status()
		_load_game()
		_load_my_player()
		_load_players()
		return {}

	# A slower roster request must not roll back the confirmed destination.
	if _loading:
		_reload = true
	var player: Player = players[my_player_id]
	player.position = maxi(player.position, int(result.data.position))
	# The winner can lose Realtime before game.updated arrives.
	if player.position == finish:
		_finished = true
		_emit_roll_status()
	elif _last_roll_at == previous_roll:
		_last_roll_at = -1
		_emit_roll_status()
		_load_my_player()
	return result.data


## Returns copies in acquisition order, or an empty dictionary on failure.
func load_inventory() -> Dictionary:
	var result := await _functions.invoke("list-my-inventory", {"gameId": _game_id})
	if result.error != null or not result.data.get("inventory") is Array:
		return {}

	var items: Array[Dictionary] = []
	if not result.data.inventory.is_empty() and _item_kinds.is_empty():
		if _loading_items:
			await catalog_request_finished
		else:
			await _load_items()
	for item in result.data.inventory:
		if not _valid_copy(item) or item.playerId != my_player_id:
			return {}
		var kind: String = _item_kinds.get(item.itemId, "")
		if kind not in ["banana", "magnet"]:
			return {}
		items.append({"id": item.id, "kind": kind})
	return {"items": items}


## Placeholder until the server supports consuming an inventory copy.
func use_item(copy_id: String) -> void:
	print_debug("use_item: ", copy_id)


## Routes game and private player events for the selected board.
func on_broadcast_received(topic: String, event: String, payload: Dictionary) -> void:
	print("[Realtime] ", topic, " ", event, " ", JSON.stringify(payload))
	if topic == _user_topic:
		if event == "player-private.updated":
			_receive_private_player(payload.get("playerPrivate"))
		elif event == "inventory.added":
			_receive_item(payload.get("item"))
	elif topic == "game:" + _game_id:
		if event == "game.updated":
			_receive_game(payload.get("game"))
		elif event == "player.updated":
			_receive_player(payload.get("player"))


func _receive_player(data: Variant) -> void:
	var player := Player.from_data(data)
	if not player:
		push_warning("Invalid player.updated payload")
		return

	if _loading:
		_reload = true
	var previous: Player = players.get(player.id)
	players[player.id] = player
	player_updated.emit(player, previous)
	if player.id != my_player_id:
		return
	if not _balance_synced or not previous:
		# A first update after a failed refresh can include missed transactions.
		_balance_synced = not _loading
		_emit_balance()
	elif player.coins != previous.coins:
		balance_updated.emit(player, player.coins - previous.coins)


func _valid_roll(data: Dictionary, finish: int) -> bool:
	for key in ["value", "position"]:
		var number: Variant = data.get(key)
		if not (number is int or number is float) or number < 1 or int(number) != number:
			return false
	return data.position <= finish


func _load_game() -> void:
	var version := _snapshot_version
	var result := await _functions.invoke("get-game", {"gameId": _game_id})
	if result.error != null:
		push_warning("Could not load the game")
		return
	var game: Variant = result.data.get("game")
	# A finish is final even if a local roll completed during the request.
	if version == _snapshot_version or (game is Dictionary and game.get("finishedAt") != null):
		_receive_game(game)


func _receive_game(data: Variant) -> void:
	if not data is Dictionary or data.get("id") != _game_id or not data.has("finishedAt"):
		return
	_game_checked = true
	_finished = _finished or data.finishedAt != null
	_emit_roll_status()


func _load_players() -> void:
	_balance_synced = false
	if _loading:
		_reload = true
		return

	_loading = true
	while true:
		_reload = false
		var result := await _functions.invoke("list-players", {"gameId": _game_id})
		# A broadcast or reconnect during the request makes its snapshot unreliable.
		if _reload:
			continue
		if result.error != null:
			push_warning("Could not load players")
		else:
			_replace_players(result.data.get("players"))
		break
	_loading = false
	_flush_items()


func _load_my_player() -> void:
	var version := _snapshot_version
	var result := await _functions.invoke("get-my-player", {"gameId": _game_id})
	if version != _snapshot_version:
		return
	if result.error != null:
		push_warning("Could not identify the current player")
		return
	_receive_private_player(result.data)


func _receive_private_player(data: Variant) -> void:
	if not data is Dictionary or data.get("gameId") != _game_id:
		return
	if not data.get("playerId") is String or data.playerId.is_empty():
		return
	if my_player_id.is_empty():
		my_player_id = data.playerId
		_emit_balance()
		_flush_items()

	if data.playerId != my_player_id or not data.has("lastRollAt"):
		return
	var timestamp := 0
	if data.lastRollAt != null:
		if not data.lastRollAt is String:
			return
		timestamp = Time.get_unix_time_from_datetime_string(data.lastRollAt)
		if timestamp <= 0:
			return
	# A pending snapshot can arrive after a more recent private broadcast.
	if timestamp > _last_roll_at:
		_last_roll_at = timestamp
		_emit_roll_status()


func _emit_roll_status() -> void:
	var ready := _game_checked and not _finished and players.has(my_player_id)
	roll_status_changed.emit(_last_roll_at if ready else -1)


func _load_items() -> void:
	if _loading_items or not _item_kinds.is_empty():
		return
	_loading_items = true
	var result := await _functions.invoke("list-items")
	_loading_items = false
	if result.error != null or not result.data.get("items") is Array:
		push_warning("Could not load item catalog")
	else:
		for item in result.data.items:
			if item is Dictionary and item.get("id") is String and item.get("kind") is String:
				_item_kinds[item.id] = item.kind
	catalog_request_finished.emit()
	_flush_items()


func _valid_copy(item: Variant) -> bool:
	if not item is Dictionary:
		return false
	for key in ["id", "playerId", "itemId"]:
		if not item.get(key) is String or item[key].is_empty():
			return false
	return true


func _receive_item(item: Variant) -> void:
	if not _valid_copy(item):
		return
	_pending_items.append(item)
	if _item_kinds.is_empty():
		_load_items()
	else:
		_flush_items()


func _flush_items() -> void:
	# Wait for the player's identity, initial balance and item catalog.
	if my_player_id.is_empty() or _loading or _item_kinds.is_empty():
		return
	for item in _pending_items:
		if item.playerId != my_player_id or _seen_items.has(item.id):
			continue
		var kind: String = _item_kinds.get(item.itemId, "")
		if kind in ["banana", "magnet"]:
			_seen_items[item.id] = true
			item_added.emit(my_player_id, kind)
	_pending_items.clear()


func _emit_balance() -> void:
	# The identity and roster requests can finish in either order.
	if players.has(my_player_id):
		balance_updated.emit(players[my_player_id], 0)


func _replace_players(entries: Variant) -> void:
	if not entries is Array:
		push_warning("Invalid list-players response")
		return
	var roster: Dictionary[String, Player] = {}
	for entry in entries:
		var player := Player.from_data(entry)
		if not player:
			push_warning("Invalid player in list-players response")
			return
		roster[player.id] = player
	players = roster
	_balance_synced = true
	players_loaded.emit()
	_emit_balance()
	_emit_roll_status()
