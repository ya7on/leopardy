class_name EffectToken
extends Node3D
## The token shows the effect next to the pawn.

## The controls use the new symbol and color.
signal appearance_changed

enum Category { NEGATIVE, POSITIVE, PROTECTIVE, GOLDEN }

const COLORS := [Color("#803dc4"), Color("#168654"), Color("#2775bd"), Color("#b37108")]

@export var face_material: StandardMaterial3D
@export var symbol: Label3D
var category := Category.NEGATIVE
var caption: String
var kind := ""


## The label gives the range of the die.
static func label_for(effect: String) -> String:
	return "GAME_GOLDEN" if effect == "golden_dice" else "GAME_CURSED"


## The same token can show either dice effect.
func display(effect: String) -> void:
	var golden := effect == "golden_dice"
	category = Category.GOLDEN if golden else Category.NEGATIVE
	caption = "GOLDEN_TITLE" if golden else "EFFECT_CURSE"
	symbol.text = "4–6" if golden else "1–3"
	face_material.albedo_color = COLORS[category]
	appearance_changed.emit()


## The description shows when the effect starts and stops.
func description(current: bool) -> String:
	var prefix := "GOLDEN_" if category == Category.GOLDEN else "EFFECT_"
	return tr(prefix + ("NOW" if current else "NEXT")) + "\n" + tr(prefix + "SKIP")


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
