class_name ListPlayersResponse
extends RefCounted
## Players in the order returned by list-players.

var players: Array[Player] = []


func _init(data: Dictionary) -> void:
	for entry in data.players:
		var player := Player.new()
		player.id = entry.id
		player.position = int(entry.position)
		player.coins = int(entry.coins)
		players.append(player)
