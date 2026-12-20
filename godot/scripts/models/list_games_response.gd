class_name ListGamesResponse
extends RefCounted
## The current user's games in server order.

var games: Array[Game] = []


func _init(data: Dictionary) -> void:
	for entry in data.games:
		games.append(Game.new(entry))
