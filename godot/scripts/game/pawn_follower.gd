class_name PawnFollower
extends PathFollow3D
## This node moves the pawn and its camera together along the road.

const PAWN_SPACING := 0.5
const TILE_HEIGHT := 0.22

@export_category("Nodes")
@export var pawn: Pawn
@export var camera: Camera3D

var board_position: int


## This method puts the pawn at the specified grid position and sets its scale.
func place(slot: int, factor: float) -> void:
	var offset := Vector3(slot % 3 - 1, 0, floori(slot / 3.0) - 1) * PAWN_SPACING
	offset.y = TILE_HEIGHT * (1.0 - factor)
	pawn.global_position = global_position + offset
	pawn.scale = Vector3.ONE * factor
