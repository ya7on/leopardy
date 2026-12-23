class_name Pawn
extends Node3D
## Displays a player's shape and color and moves along the board's path.

@export_category("Appearance")
@export var shapes: Array[PackedScene]
@export var colors: Array[Color]

@export_category("Movement")
@export var seconds_per_step := 0.3

var player_id: String

var _curve: Curve3D
var _step: float
var _progress := 0.0


func _ready() -> void:
	var id_hash := player_id.hash()
	var color_index := (id_hash & 0xFFFF) % colors.size()
	var shape_index := (id_hash >> 16) % shapes.size()

	var shape: PawnShape = shapes[shape_index].instantiate()
	shape.set_color(colors[color_index])
	add_child(shape)


## Places the pawn at its initial board position without animation.
func place_on_path(curve: Curve3D, step: float, start: int) -> void:
	_curve = curve
	_step = step
	_set_progress(start)


## Moves along the curve at a constant speed in board steps.
func move_to(target: int) -> void:
	var duration := absf(target - _progress) * seconds_per_step
	create_tween().tween_method(_set_progress, _progress, float(target), duration)


func _set_progress(progress: float) -> void:
	_progress = progress
	position = _curve.sample_baked(_step * progress)
