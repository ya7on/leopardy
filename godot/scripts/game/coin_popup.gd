class_name CoinPopup
extends ColorRect
## Shows one signed coin change until the player dismisses it.

const TURN_SECONDS := 3.0

var _angle := 0.0

@onready var _coin: Node3D = %Coin
@onready var _amount: Label = %Amount
@onready var _confirm: Button = %Confirm


func _process(delta: float) -> void:
	if not is_visible_in_tree():
		return
	_angle = fmod(_angle + delta * TAU / TURN_SECONDS, TAU)
	_coin.rotation.y = _angle
	_coin.position.y = sin(_angle * 2.0) * 0.065


## The server has already applied the change. Closing only dismisses the message.
func show_change(change: int) -> void:
	_angle = 0.0
	_amount.text = ("+" if change > 0 else "−") + str(absi(change))
	_confirm.text = "COINS_GAINED" if change > 0 else "COINS_SPENT"
	show()
	_confirm.grab_focus()


func _on_resized() -> void:
	var frame: Control = $Frame
	frame.pivot_offset = frame.size / 2.0
	var available := size / (frame.size + Vector2(32, 88))
	frame.scale = Vector2.ONE * minf(1.0, minf(available.x, available.y))
