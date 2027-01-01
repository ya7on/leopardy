class_name Island
extends Node3D
## The mascot and the die move on the menu board.

@export var mascot: Node3D
@export var die: Node3D


func _ready() -> void:
	var idle := create_tween().set_loops().set_trans(Tween.TRANS_SINE)
	idle.tween_property(mascot, "rotation:y", 0.47, 2.1)
	idle.tween_property(mascot, "rotation:y", 0.18, 2.1)
	var spin := create_tween().set_loops()
	spin.tween_property(die, "rotation:y", TAU, 9.0).from(0.0)
	var bob := create_tween().set_loops().set_trans(Tween.TRANS_SINE)
	bob.tween_property(die, "position:y", die.position.y + 0.2, 1.2)
	bob.tween_property(die, "position:y", die.position.y, 1.2)
