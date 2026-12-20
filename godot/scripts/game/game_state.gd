class_name GameState
extends RefCounted
## Owns player data for the selected game across Realtime reconnects.

## The full roster is ready for immediate placement.
signal players_loaded
## A broadcast replaced one player. The previous value is null for a new player.
signal player_updated(player: Player, previous: Player)
## A zero change sets the local balance silently on first load or resync.
signal balance_updated(player: Player, change: int)
## The last roll in UTC seconds, or zero if the player has never rolled.
signal last_roll_updated(timestamp: int)
## A new inventory copy belongs to the signed-in player in this game.
signal item_added(player_id: String, kind: String)

var players: Dictionary[String, Player] = {}

var _game_id: String
var _user_topic: String
var _my_player_id: String
var _last_roll_at := -1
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


## Routes public and private player events for this game.
func on_broadcast_received(topic: String, event: String, payload: Dictionary) -> void:
	print("[Realtime] ", topic, " ", event, " ", JSON.stringify(payload))
	if topic == _user_topic and event == "player-private.updated":
		_receive_private_player(payload.get("playerPrivate"))
		return
	if topic == _user_topic and event == "inventory.added":
		_receive_item(payload.get("item"))
		return
	if topic != "game:" + _game_id or event != "player.updated":
		return
	var player := Player.from_data(payload.get("player"))
	if not player:
		push_warning("Invalid player.updated payload")
		return

	if _loading:
		_reload = true
	var previous: Player = players.get(player.id)
	players[player.id] = player
	player_updated.emit(player, previous)
	if player.id != _my_player_id:
		return
	if not _balance_synced or not previous:
		# A first update after a failed refresh can include missed transactions.
		_balance_synced = not _loading
		_emit_balance()
	elif player.coins != previous.coins:
		balance_updated.emit(player, player.coins - previous.coins)


func _load_my_player() -> void:
	var result := await _functions.invoke("get-my-player", {"gameId": _game_id})
	if result.error != null:
		push_warning("Could not identify the current player")
		return
	_receive_private_player(result.data)


func _receive_private_player(data: Variant) -> void:
	if not data is Dictionary or data.get("gameId") != _game_id:
		return
	if not data.get("playerId") is String or data.playerId.is_empty():
		return
	if _my_player_id.is_empty():
		_my_player_id = data.playerId
		_emit_balance()
		_flush_items()

	if data.playerId != _my_player_id or not data.has("lastRollAt"):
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
		last_roll_updated.emit(timestamp)


func _load_items() -> void:
	if _loading_items or not _item_kinds.is_empty():
		return
	_loading_items = true
	var result := await _functions.invoke("list-items")
	_loading_items = false
	if result.error != null or not result.data.get("items") is Array:
		push_warning("Could not load item catalog")
		return
	for item in result.data.items:
		if item is Dictionary and item.get("id") is String and item.get("kind") is String:
			_item_kinds[item.id] = item.kind
	_flush_items()


func _receive_item(item: Variant) -> void:
	if not item is Dictionary:
		return
	for key in ["id", "playerId", "itemId"]:
		if not item.get(key) is String or item[key].is_empty():
			return
	_pending_items.append(item)
	if _item_kinds.is_empty():
		_load_items()
	else:
		_flush_items()


func _flush_items() -> void:
	# Wait for the player's identity, initial balance and item catalog.
	if _my_player_id.is_empty() or _loading or _item_kinds.is_empty():
		return
	for item in _pending_items:
		if item.playerId != _my_player_id or _seen_items.has(item.id):
			continue
		var kind: String = _item_kinds.get(item.itemId, "")
		if kind in ["banana", "magnet"]:
			_seen_items[item.id] = true
			item_added.emit(_my_player_id, kind)
	_pending_items.clear()


func _emit_balance() -> void:
	# The identity and roster requests can finish in either order.
	if players.has(_my_player_id):
		balance_updated.emit(players[_my_player_id], 0)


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
