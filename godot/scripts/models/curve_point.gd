class_name CurvePoint
extends RefCounted
## Each point on the curve has a position and two offsets to its control points.

var position: Vector3
var in_handle: Vector3
var out_handle: Vector3


func _init(data: Dictionary) -> void:
	position = _vector(data.position)
	in_handle = _vector(data["in"])
	out_handle = _vector(data["out"])


func _vector(coordinates: Array) -> Vector3:
	return Vector3(coordinates[0], coordinates[1], coordinates[2])
