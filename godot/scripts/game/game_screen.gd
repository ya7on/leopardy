class_name GameScreen
extends Node3D
## Places board tiles and gently sways the camera.

const SWAY_PERIOD := 18.0
const TILE_COLORS := {
	"bonus": Color("25cfa4"),
	"penalty": Color("ff665b"),
	"gift": Color("ffca19"),
}

@export_category("Board")
@export var tile_scene: PackedScene
@export var finish_material: ShaderMaterial

var _sway_time := 0.0

@onready var _camera_pivot: Node3D = $CameraPivot


func _process(delta: float) -> void:
	if not is_visible_in_tree():
		return

	_sway_time = fmod(_sway_time + delta, SWAY_PERIOD)
	var phase := TAU * _sway_time / SWAY_PERIOD
	_camera_pivot.rotation_degrees = Vector3(0.35 * sin(2.0 * phase), 0.6 * sin(phase), 0.0)


## Spaces tiles evenly along the curve, including the start at position zero.
func show_board(board: GetBoardResponse) -> void:
	var finish := -1
	var positions := board.tile_kinds.keys()
	if not positions.is_empty():
		finish = positions.max() + 1
		positions.append(finish)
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
		if cell == finish:
			tile.get_node("Face").material_override = finish_material
		elif cell != 0:
			var face: MeshInstance3D = tile.get_node("Face")
			face.material_override.albedo_color = TILE_COLORS[board.tile_kinds[cell]]
	show()
