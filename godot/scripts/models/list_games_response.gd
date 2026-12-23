class_name ListGamesResponse
extends RefCounted
## The response contains the games of the current user in the sequence from the server.

var games: Array[Game] = []


func _init(data: Dictionary) -> void:
	for entry in data.games:
		games.append(Game.new(entry))
