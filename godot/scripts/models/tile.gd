class_name Tile
extends RefCounted
## The model gives the type of a board tile.

var kind: String


func _init(data: Dictionary) -> void:
	kind = data.kind
