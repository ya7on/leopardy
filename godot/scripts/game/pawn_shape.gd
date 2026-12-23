class_name PawnShape
extends Node3D
## All parts of one pawn use the same material.

@export_category("Appearance")
@export var material: StandardMaterial3D


## This method sets all parts of the shape to the color of the player.
func set_color(color: Color) -> void:
	material.albedo_color = color
