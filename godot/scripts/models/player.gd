class_name Player
extends RefCounted
## A player's public state within a game.

var id: String
var position: int
var coins: int


func _init(data: Dictionary) -> void:
	id = data.id
	position = data.position
	coins = data.coins
