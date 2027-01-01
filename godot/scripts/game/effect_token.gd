class_name EffectToken
extends Node3D
## The token shows the effect next to the pawn.

enum Category { NEGATIVE, POSITIVE, PROTECTIVE }

const COLORS := [Color("#803dc4"), Color("#168654"), Color("#2775bd")]

@export var face_material: StandardMaterial3D
@export var symbol: Label3D
@export var category := Category.NEGATIVE
@export var caption: String
@export var current_turn: String
@export var next_turn: String
@export var skip: String

var active := false


func _ready() -> void:
	face_material.albedo_color = COLORS[category]


## The description shows when the effect starts and stops.
func description(current: bool) -> String:
	return tr(current_turn if current else next_turn) + "\n" + tr(skip)


## The token moves to the pawn when the player gets the effect.
func arrive() -> void:
	show()
	var tween := create_tween().set_parallel(true)
	tween.set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	var start := global_position + Vector3.UP * 0.68 + global_basis.x.normalized() * 0.42
	tween.tween_property(self, "global_position", global_position, 0.38).from(start).set_ease(
		Tween.EASE_IN
	)
	tween.tween_property(self, "scale", scale, 0.24).from(scale * 0.15)
	tween.tween_property(self, "rotation:y", rotation.y, 0.38).from(rotation.y + TAU)
	await tween.finished


## The token moves up and decreases in size when the effect stops.
func dismiss() -> void:
	if not visible:
		return
	var rest := transform
	var tween := create_tween().set_parallel(true)
	tween.set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tween.tween_property(self, "position:y", position.y + 0.36, 0.24)
	tween.tween_property(self, "scale", scale * 0.01, 0.18).set_delay(0.06)
	await tween.finished
	hide()
	transform = rest
