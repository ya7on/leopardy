class_name Cardboard
extends Node3D
## Builds the board top and rim with the same texture density on every face.

const UNITS_PER_REPEAT := 8.0

@export var table: MeshInstance3D

@export_category("Dimensions")
@export var width := 21.0:
	set(value):
		width = maxf(value, 0.01)
		_rebuild()
@export var length := 16.0:
	set(value):
		length = maxf(value, 0.01)
		_rebuild()
@export var thickness := 0.4:
	set(value):
		thickness = maxf(value, 0.01)
		_rebuild()
@export var corner_cut := 0.6:
	set(value):
		corner_cut = maxf(value, 0.0)
		_rebuild()

@onready var _top: MeshInstance3D = $BoardTop
@onready var _side: MeshInstance3D = $BoardSide


func _ready() -> void:
	_rebuild()


func _rebuild() -> void:
	if not is_node_ready():
		return

	var x := width / 2.0
	var z := length / 2.0
	var cut := minf(corner_cut, minf(x, z))
	var outline := PackedVector3Array(
		[
			Vector3(-x + cut, 0, -z),
			Vector3(x - cut, 0, -z),
			Vector3(x, 0, -z + cut),
			Vector3(x, 0, z - cut),
			Vector3(x - cut, 0, z),
			Vector3(-x + cut, 0, z),
			Vector3(-x, 0, z - cut),
			Vector3(-x, 0, -z + cut),
		]
	)
	for i in range(outline.size() - 1, -1, -1):
		if outline[i] == outline[i - 1]:
			outline.remove_at(i)

	_top.mesh = _build_top(outline)
	_side.mesh = _build_side(outline)
	table.position.y = position.y - thickness


func _build_top(outline: PackedVector3Array) -> ArrayMesh:
	var normals := PackedVector3Array()
	var uvs := PackedVector2Array()
	var indices := PackedInt32Array()
	var offset := Vector2(width, length) / 2.0
	for point in outline:
		normals.append(Vector3.UP)
		uvs.append((Vector2(point.x, point.z) + offset) / UNITS_PER_REPEAT)
	for i in range(1, outline.size() - 1):
		indices.append_array(PackedInt32Array([0, i, i + 1]))
	return _mesh(outline, normals, uvs, indices)


func _build_side(outline: PackedVector3Array) -> ArrayMesh:
	var vertices := PackedVector3Array()
	var normals := PackedVector3Array()
	var uvs := PackedVector2Array()
	var indices := PackedInt32Array()
	var down := Vector3.DOWN * thickness
	var distance := 0.0
	for i in outline.size():
		var a := outline[i]
		var b := outline[(i + 1) % outline.size()]
		var edge := b - a
		var normal := Vector3.UP.cross(edge).normalized()
		var start := vertices.size()
		for point in [a, a + down, b, b + down]:
			vertices.append(point)
			normals.append(normal)
		uvs.append(Vector2(distance, 0) / UNITS_PER_REPEAT)
		uvs.append(Vector2(distance, thickness) / UNITS_PER_REPEAT)
		distance += edge.length()
		uvs.append(Vector2(distance, 0) / UNITS_PER_REPEAT)
		uvs.append(Vector2(distance, thickness) / UNITS_PER_REPEAT)
		for index in [0, 1, 2, 2, 1, 3]:
			indices.append(start + index)
	return _mesh(vertices, normals, uvs, indices)


func _mesh(
	vertices: PackedVector3Array,
	normals: PackedVector3Array,
	uvs: PackedVector2Array,
	indices: PackedInt32Array
) -> ArrayMesh:
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = vertices
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	arrays[Mesh.ARRAY_INDEX] = indices
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return mesh
