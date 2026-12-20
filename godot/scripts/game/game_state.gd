class_name GameState
extends RefCounted
## Owns player data for the selected game across Realtime reconnects.

## The full roster is ready for immediate placement.
signal players_loaded
## A broadcast replaced one player. The previous value is null for a new player.
signal player_updated(player: Player, previous: Player)
## A zero change sets the local balance silently on first load or resync.
signal balance_updated(player: Player, change: int)

var players: Dictionary[String, Player] = {}

var _game_id: String
var _my_player_id: String
var _functions: SupabaseFunctions
var _loading := false
var _reload := false
var _balance_synced := false


func _init(game_id: String, functions: SupabaseFunctions) -> void:
	_game_id = game_id
	_functions = functions


## Refreshes the roster whenever the game subscription is confirmed.
func on_subscribed(topic: String) -> void:
	if topic != "game:" + _game_id:
		return
	_balance_synced = false
	if _loading:
		_reload = true
		return

	_loading = true
	if _my_player_id.is_empty():
		_load_my_player()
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


## Applies updates only from the current game's private channel.
func on_broadcast_received(topic: String, event: String, payload: Dictionary) -> void:
	print("[Realtime] ", topic, " ", event, " ", JSON.stringify(payload))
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
	if result.error != null or not result.data.get("playerId") is String:
		push_warning("Could not identify the current player")
		return
	_my_player_id = result.data.playerId
	_emit_balance()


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
