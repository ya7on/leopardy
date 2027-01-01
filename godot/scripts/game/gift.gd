class_name Gift
extends Node3D
## The lid and bow move together when the box opens.

@export var lid: Array[Node3D]
@export var ribbon: Node3D
@export var tie: Node3D


## The item comes out when the lid moves away.
func open() -> void:
	var appear := create_tween().set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	appear.tween_property(self, "scale", scale, 0.24).from(Vector3.ZERO)
	await appear.finished
	ribbon.hide()
	tie.hide()
	var lift := create_tween().set_parallel(true)
	for part in lid:
		lift.tween_property(part, "position", part.position + Vector3(0.42, 0.7, 0), 0.2)
		lift.tween_property(part, "scale", Vector3.ZERO, 0.18).set_delay(0.1)
	await lift.finished
	create_tween().tween_property(self, "scale", Vector3.ZERO, 0.24)
