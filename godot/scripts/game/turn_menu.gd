class_name TurnMenu
extends PanelContainer
## This menu shows the actions for the local turn.

## The player selected the die.
signal rolled
## The player selected the inventory.
signal inventory_opened
## The player selected the shop.
signal shop_opened

@export var badge: Button
@export var die: ItemPreview
@export var parcel: ItemPreview
@export var coin: ItemPreview
@export var inventory: Label
@export var range_label: Label

var _slide: Tween


func _ready() -> void:
	parcel.display("parcel")
	coin.display("coin")


## The menu moves into view after the camera stops.
func display(effect: String, count: int) -> void:
	die.display(effect if effect else "die")
	badge.visible = not effect.is_empty()
	range_label.text = {"cursed_dice": "EFFECT_RANGE", "golden_dice": "GOLDEN_RANGE"}.get(
		effect, "GAME_DIE_RANGE"
	)
	inventory.text = tr("GAME_INVENTORY") + "  ·  " + str(count)
	if visible:
		return
	show()
	if _slide:
		_slide.kill()
	_slide = create_tween().set_parallel(true)
	_slide.set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_slide.tween_property(self, "offset_left", -206.0, 0.24).from(-90.0)
	_slide.tween_property(self, "offset_right", 206.0, 0.24).from(322.0)
	_slide.tween_property(self, "modulate:a", 1.0, 0.18).from(0.0)


func _roll() -> void:
	rolled.emit()


func _inventory() -> void:
	inventory_opened.emit()


func _shop() -> void:
	shop_opened.emit()
