class_name PawnShape
extends Node3D
## All parts of one pawn use the same material.

@export_category("Appearance")
@export var material: StandardMaterial3D

@onready var _animation_player: AnimationPlayer = $AnimationPlayer


func _ready() -> void:
	for animation in [&"idle", &"walk"]:
		_animation_player.get_animation(animation).loop_mode = Animation.LOOP_LINEAR


## This method sets all parts of the shape to the color of the player.
func set_color(color: Color) -> void:
	material.albedo_color = color


## This method starts the animation with a transition time of 0.1 seconds.
func play(animation: StringName) -> void:
	_animation_player.play(animation, 0.1)
