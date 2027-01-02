class_name BoardCamera
extends Camera3D
## The camera keeps the board between the controls when the window size changes.

@export var margins := Vector4(272, 152, 272, 122)

var _bounds: Rect2


func _ready() -> void:
	get_viewport().size_changed.connect(_fit_board)


## The map and the target view use the same board limits.
func frame(bounds: Rect2) -> void:
	_bounds = bounds
	_fit_board()


func _fit_board() -> void:
	var size := get_viewport().get_visible_rect().size
	if size.x <= 0 or size.y <= 0 or not _bounds.has_area():
		return
	var center := _bounds.get_center()
	var unit := tan(deg_to_rad(fov * 0.5)) / size.y
	var offset := Vector2(margins.z - margins.x, margins.y - margins.w) * unit
	var area := (size - Vector2(margins.x + margins.z, margins.y + margins.w)) * unit
	var distance := 0.0
	for corner in [
		_bounds.position,
		_bounds.end,
		Vector2(_bounds.end.x, _bounds.position.y),
		Vector2(_bounds.position.x, _bounds.end.y)
	]:
		var p := basis.inverse() * Vector3(corner.x - center.x, 0, corner.y - center.y)
		var width := absf(p.x - offset.x * p.z) / area.x
		var height := absf(p.y - offset.y * p.z) / area.y
		distance = maxf(distance, p.z + maxf(width, height))
	position = Vector3(center.x, 0, center.y) + basis * Vector3(offset.x, offset.y, 1) * distance
	far = maxf(4000.0, distance * 4.0)
