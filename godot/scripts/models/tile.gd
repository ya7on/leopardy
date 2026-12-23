class_name Tile
extends RefCounted
## The model gives the ID, position and kind of a board tile.

var id: String
var position: int
var kind: String


func _init(data: Dictionary) -> void:
	id = data.id
	position = data.position
	kind = data.kind
