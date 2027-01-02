class_name BoardSurface
extends Node3D
## The full path determines the position and size of the cardboard.

const MARGIN := 2.4

@export var surface: CSGPolygon3D
@export var edge: CSGPolygon3D
@export var table: MeshInstance3D
@export var scenery: Node3D

var _anchors: Dictionary[Node3D, Vector3] = {}


func _ready() -> void:
	var original := Rect2()
	for vertex in surface.polygon:
		original = original.expand(vertex)
	for prop: Node3D in scenery.get_children():
		_anchors[prop] = prop.position / Vector3(original.size.x / 2, 1, original.size.y / 2)


## The margin includes the start and finish platforms.
func fit(curve: Curve3D) -> Rect2:
	var points := curve.get_baked_points()
	var bounds := Rect2(Vector2(points[0].x, points[0].z), Vector2.ZERO)
	for point in points:
		bounds = bounds.expand(Vector2(point.x, point.z))
	bounds = bounds.grow(MARGIN)
	var center := bounds.get_center()
	position = Vector3(center.x, 0, center.y)
	var half := bounds.size / 2
	surface.polygon = _outline(half)
	edge.polygon = _outline(half + Vector2.ONE * 0.08)
	var paper := surface.material as StandardMaterial3D
	paper.uv1_scale = Vector3(bounds.size.x, bounds.size.y, 1) / 4.2
	var wood := table.mesh as PlaneMesh
	var side := maxf(288.0, bounds.size.length() * 8.0)
	wood.size = Vector2.ONE * side
	var material := wood.material as StandardMaterial3D
	material.uv1_scale = Vector3(side / 10.0, side / 10.0, 1)
	_place_scenery(curve, half)
	return bounds


func _outline(half: Vector2) -> PackedVector2Array:
	var x := half.x
	var z := half.y
	const CUT := 0.6
	return PackedVector2Array(
		[
			Vector2(-x + CUT, -z),
			Vector2(x - CUT, -z),
			Vector2(x, -z + CUT),
			Vector2(x, z - CUT),
			Vector2(x - CUT, z),
			Vector2(-x + CUT, z),
			Vector2(-x, z - CUT),
			Vector2(-x, -z + CUT)
		]
	)


func _place_scenery(curve: Curve3D, half: Vector2) -> void:
	var placed: Array[Vector3] = []
	for prop: Node3D in _anchors:
		var point := _anchors[prop] * Vector3(half.x, 1, half.y)
		point.x = clampf(point.x, -half.x + 1, half.x - 1)
		point.z = clampf(point.z, -half.y + 1, half.y - 1)
		var location := position + point
		prop.visible = location.distance_to(curve.get_closest_point(location)) > MARGIN
		for previous in placed:
			if point.distance_to(previous) < 1.65:
				prop.hide()
		if prop.visible:
			prop.position = point
			placed.append(point)
