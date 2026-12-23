class_name CurvePoint
extends RefCounted
## Each point on the curve has a position and two offsets to its control points.

var position: Vector3
var in_handle: Vector3
var out_handle: Vector3


func _init(data: Dictionary) -> void:
	position = Vector3(data.position[0], data.position[1], data.position[2])
	in_handle = Vector3(data["in"][0], data["in"][1], data["in"][2])
	out_handle = Vector3(data["out"][0], data["out"][1], data["out"][2])
