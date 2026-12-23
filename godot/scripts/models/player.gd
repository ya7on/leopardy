class_name Player
extends RefCounted
## The model gives the player ID, Auth user ID, position and coins of one player in one game.

var id: String
var user_id: String
var position: int
var coins: int


func _init(data: Dictionary) -> void:
	id = data.id
	user_id = data.userId
	position = data.position
	coins = data.coins


## This method returns null for incorrect player data or a position after the finish.
static func from_data(data: Variant, step_count: int) -> Player:
	if not data is Dictionary or not data.get("id") is String or data.id.is_empty():
		return null
	if not data.get("userId") is String or data.userId.is_empty():
		return null
	if not _is_valid_count(data.get("position")) or not _is_valid_count(data.get("coins")):
		return null
	if data.position > step_count:
		return null
	return Player.new(data)


static func _is_valid_count(value: Variant) -> bool:
	return (value is float or value is int) and value >= 0 and value == int(value)
