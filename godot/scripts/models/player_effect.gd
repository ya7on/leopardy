class_name PlayerEffect
extends RefCounted
## The server counts the turns of the player with the effect.

var player_id: String
var kind: String
var remaining_turns: int


func _init(data: Dictionary) -> void:
	player_id = data.playerId
	kind = data.kind
	remaining_turns = data.remainingTurns
