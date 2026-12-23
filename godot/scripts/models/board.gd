class_name Board
extends RefCounted
## The board keeps the tiles and curve points in the sequence from the server.

var id: String
var name: String
var tiles: Array[Tile] = []
var curve: Array[CurvePoint] = []
## The step count includes the last step to the finish.
var step_count: int


func _init(data: Dictionary) -> void:
	id = data.id
	name = data.name
	for entry in data.tiles:
		tiles.append(Tile.new(entry))
	step_count = tiles.size() + 1
	for entry in data.curve:
		curve.append(CurvePoint.new(entry))
