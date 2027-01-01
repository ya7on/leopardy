class_name BoardCamera
extends Camera3D
## The camera keeps the full width of the board in a narrow window.

const BOARD_ASPECT := 1.6

var _initial_position: Vector3


func _ready() -> void:
	_initial_position = position
	get_viewport().size_changed.connect(_fit_board)
	_fit_board()


func _fit_board() -> void:
	var size_px := get_viewport().get_visible_rect().size
	if size_px.x <= 0 or size_px.y <= 0:
		return
	position = _initial_position * maxf(1.0, BOARD_ASPECT / size_px.aspect())
