class_name PawnShape
extends Node3D
## Shares one material across the parts of a single pawn.

@export_category("Appearance")
@export var material: StandardMaterial3D


## Tints all parts of this shape with the player's color.
func set_color(color: Color) -> void:
	material.albedo_color = color
