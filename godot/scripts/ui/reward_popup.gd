class_name RewardPopup
extends ColorRect
## Shows a rotating coin or inventory item until the player dismisses it.

const TURN_SECONDS := 3.0

var _angle := 0.0

@onready var _model: Node3D = %Coin
@onready var _title: Label = %Title
@onready var _amount: Label = %Amount
@onready var _confirm: Button = %Confirm


func _process(delta: float) -> void:
	if not is_visible_in_tree():
		return
	_angle = fmod(_angle + delta * TAU / TURN_SECONDS, TAU)
	_model.rotation.y = _angle
	_model.position.y = sin(_angle * 2.0) * 0.065


## The server has already applied the change. Closing only dismisses the message.
func show_change(change: int) -> void:
	_title.text = "COINS_TITLE"
	_title.custom_minimum_size.x = 0
	_title.remove_theme_font_size_override("font_size")
	_amount.add_theme_font_size_override("font_size", 64)
	_amount.text = ("+" if change > 0 else "−") + str(absi(change))
	_confirm.text = "REWARD_OK" if change > 0 else "COINS_SPENT"
	_present(%Coin)


## Displays an item already added to this player's inventory.
func show_item(kind: String) -> void:
	_title.text = "ITEM_TITLE"
	_title.custom_minimum_size.x = 328
	_title.add_theme_font_size_override("font_size", 30)
	_amount.add_theme_font_size_override("font_size", 40)
	_confirm.text = "REWARD_OK"
	match kind:
		"banana":
			_amount.text = "ITEM_BANANA"
			_present(%Banana)
		"magnet":
			_amount.text = "ITEM_MAGNET"
			_present(%Magnet)


func _present(model: Node3D) -> void:
	_angle = 0.0
	_model.hide()
	_model = model
	_model.show()
	show()
	_confirm.grab_focus()


func _on_resized() -> void:
	var frame: Control = $Frame
	frame.pivot_offset = frame.size / 2.0
	var available := size / (frame.size + Vector2(32, 88))
	frame.scale = Vector2.ONE * minf(1.0, minf(available.x, available.y))
