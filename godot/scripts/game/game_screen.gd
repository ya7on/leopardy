class_name GameScreen
extends Node3D
## Displays the field and gently sways the camera.

const SWAY_PERIOD := 18.0

var _sway_time := 0.0

@onready var _camera_pivot: Node3D = $CameraPivot


func _process(delta: float) -> void:
	if not is_visible_in_tree():
		return

	_sway_time = fmod(_sway_time + delta, SWAY_PERIOD)
	var phase := TAU * _sway_time / SWAY_PERIOD
	_camera_pivot.rotation_degrees = Vector3(0.35 * sin(2.0 * phase), 0.6 * sin(phase), 0.0)


func open(_game_id: String) -> void:
	show()


func close() -> void:
	hide()
