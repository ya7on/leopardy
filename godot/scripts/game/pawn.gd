class_name Pawn
extends Node3D
## In [code]_ready()[/code], the pawn uses the player ID to select its shape and color.

@export_category("Appearance")
@export var shapes: Array[PackedScene]
@export var colors: Array[Color]

var player_id: String

var _shape: PawnShape


func _ready() -> void:
	var id_hash := player_id.hash()
	var color_index := (id_hash & 0xFFFF) % colors.size()
	var shape_index := (id_hash >> 16) % shapes.size()

	_shape = shapes[shape_index].instantiate()
	_shape.set_color(colors[color_index])
	add_child(_shape)
	idle()


## This method starts the animation for a pawn that does not move.
func idle() -> void:
	_shape.play(&"idle")


## This method starts the animation for a pawn that moves along the road.
func walk() -> void:
	_shape.play(&"walk")
