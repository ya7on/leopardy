class_name Pawn
extends Node3D
## Selects a shape and color from the player's ID when the pawn enters the board.

@export_category("Appearance")
@export var shapes: Array[PackedScene]
@export var colors: Array[Color]

var player_id: String


func _ready() -> void:
	var id_hash := player_id.hash()
	@warning_ignore("integer_division")
	var shape_index := (id_hash / colors.size()) % shapes.size()
	add_child(shapes[shape_index].instantiate())

	var material := StandardMaterial3D.new()
	material.albedo_color = colors[id_hash % colors.size()]
	for part: GeometryInstance3D in find_children("*", "GeometryInstance3D", true, false):
		part.material_override = material
