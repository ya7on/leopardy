class_name PlayerPrivate
extends RefCounted
## The current player's private state. An empty timestamp means no roll yet.

var game_id: String
var player_id: String
var last_roll_at: String


func _init(data: Dictionary) -> void:
	game_id = data.gameId
	player_id = data.playerId
	last_roll_at = data.lastRollAt if data.lastRollAt != null else ""
