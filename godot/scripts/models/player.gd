class_name Player
extends RefCounted
## The model contains the public data for one player in one game.

var id: String
var user_id: String
var position: int
var coins: int


func _init(data: Dictionary) -> void:
	id = data.id
	user_id = data.userId
	position = data.position
	coins = data.coins
