class_name GameScreen
extends Node3D
## Places the selected board's tiles along the fixed road.

const TILE_COLORS := {
	"bonus": Color("25cfa4"),
	"penalty": Color("ff665b"),
	"gift": Color("ffca19"),
}

@export_category("Board")
@export var tile_scene: PackedScene


## Spaces tiles evenly along the curve, including the start at position zero.
func show_board(board: GetBoardResponse) -> void:
	var positions := board.tile_kinds.keys()
	if not board.tile_kinds.has(0):
		positions.append(0)
	positions.sort()

	var curve: Curve3D = $Path3D.curve
	var step := curve.get_baked_length() / maxi(1, positions.size() - 1)
	for index in positions.size():
		var cell: int = positions[index]
		var tile: Node3D = $Path3D/Start
		if cell != 0:
			tile = tile_scene.instantiate()
			$Path3D/Tiles.add_child(tile)
		tile.position = curve.sample_baked(index * step)
		if board.tile_kinds.has(cell):
			var face: MeshInstance3D = tile.get_node("Face")
			face.material_override.albedo_color = TILE_COLORS[board.tile_kinds[cell]]
	show()
