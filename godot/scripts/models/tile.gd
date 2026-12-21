class_name Tile
extends RefCounted
## A tile on a game board.

var id: String
var position: int
var kind: String


func _init(data: Dictionary) -> void:
	id = data.id
	position = data.position
	kind = data.kind
