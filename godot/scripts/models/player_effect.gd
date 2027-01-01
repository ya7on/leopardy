class_name PlayerEffect
extends RefCounted
## The effect stops at the start of the specified round.

var player_id: String
var kind: String
var expires_round: int


func _init(data: Dictionary) -> void:
	player_id = data.playerId
	kind = data.kind
	expires_round = data.expiresRound
