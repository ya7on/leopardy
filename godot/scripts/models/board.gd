class_name Board
extends RefCounted
## A game board with its tiles ordered by position.

var id: String
var name: String
var tiles: Array[Tile] = []
## Number of steps along the path, including the final step to the finish.
var step_count := 1


func _init(data: Dictionary) -> void:
	id = data.board.id
	name = data.board.name
	for entry in data.tiles:
		var tile := Tile.new(entry)
		tiles.append(tile)
		step_count = maxi(step_count, tile.position + 1)
