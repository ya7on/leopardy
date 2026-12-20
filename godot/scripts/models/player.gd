class_name Player
extends RefCounted
## Public state of one participant in a game.

var id: String
var position: int
var coins: int


## Reads the shared player format from list-players and player.updated.
static func from_data(data: Variant) -> Player:
	if not data is Dictionary or not data.get("id") is String or data.id.is_empty():
		return null
	if not _is_valid_count(data.get("position")) or not _is_valid_count(data.get("coins")):
		return null

	var player := Player.new()
	player.id = data.id
	player.position = int(data.position)
	player.coins = int(data.coins)
	return player


static func _is_valid_count(value: Variant) -> bool:
	return (value is float or value is int) and value >= 0 and value == int(value)
