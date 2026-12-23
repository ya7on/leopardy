class_name Pawn
extends PathFollow3D
## Selects a shape and color from the player's ID when the pawn enters the board.

@export_category("Appearance")
@export var shapes: Array[PackedScene]
@export var colors: Array[Color]

var player_id: String


func _ready() -> void:
	var id_hash := player_id.hash()
	var color_index := (id_hash & 0xFFFF) % colors.size()
	var shape_index := (id_hash >> 16) % shapes.size()

	var shape: PawnShape = shapes[shape_index].instantiate()
	shape.set_color(colors[color_index])
	add_child(shape)
