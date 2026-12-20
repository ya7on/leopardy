class_name GetBoardResponse
extends RefCounted
## Tile kinds keyed by their unique board positions.

var tile_kinds: Dictionary[int, String] = {}


func _init(data: Dictionary) -> void:
	for tile in data.tiles:
		tile_kinds[int(tile.position)] = tile.kind
