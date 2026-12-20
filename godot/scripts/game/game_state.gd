class_name GameState
extends RefCounted
## Owns player data for the selected game across Realtime reconnects.

## The full roster is ready for immediate placement.
signal players_loaded
## A broadcast replaced one player. The previous value is null for a new player.
signal player_updated(player: Player, previous: Player)

var players: Dictionary[String, Player] = {}

var _game_id: String
var _functions: SupabaseFunctions
var _loading := false
var _reload := false


func _init(game_id: String, functions: SupabaseFunctions) -> void:
	_game_id = game_id
	_functions = functions


## Refreshes the roster whenever the game subscription is confirmed.
func on_subscribed(topic: String) -> void:
	if topic != "game:" + _game_id:
		return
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
	players_loaded.emit()
