class_name Tile
extends RefCounted
## The model gives the type of a board tile.

var kind: String
var destination: int


func _init(data: Dictionary) -> void:
	kind = data.kind
	if kind == "portal":
		destination = int(data.destination) + 1
