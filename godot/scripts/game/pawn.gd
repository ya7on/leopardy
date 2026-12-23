class_name Pawn
extends Node3D
## In [code]_ready()[/code], the pawn uses the player ID to select its shape and color.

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
