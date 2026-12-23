class_name Board
extends RefCounted
## The board keeps the tile sequence from the server. The server puts the lowest position first.

var id: String
var name: String
var tiles: Array[Tile] = []
## The step count includes the last step to the finish.
var step_count := 1


func _init(data: Dictionary) -> void:
	id = data.board.id
	name = data.board.name
	for entry in data.tiles:
		var tile := Tile.new(entry)
		tiles.append(tile)
		step_count = maxi(step_count, tile.position + 1)
