class_name Board
extends RefCounted
## A game board with its tiles ordered by position.

var id: String
var name: String
var tiles: Array[Tile] = []


func _init(data: Dictionary) -> void:
	id = data.board.id
	name = data.board.name
	for entry in data.tiles:
		tiles.append(Tile.new(entry))
