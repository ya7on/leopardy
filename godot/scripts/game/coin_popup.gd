class_name CoinPopup
extends ColorRect
## Shows one signed coin change until the player dismisses it.

@onready var _amount: Label = %Amount
@onready var _confirm: Button = %Confirm


## The server has already applied the change. Closing only dismisses the message.
func show_change(change: int) -> void:
	_amount.text = ("+" if change > 0 else "−") + str(absi(change))
	_confirm.text = "COINS_GAINED" if change > 0 else "COINS_SPENT"
	show()
	_confirm.grab_focus()


func _on_resized() -> void:
	var frame: Control = $Frame
	frame.pivot_offset = frame.size / 2.0
	var available := size / (frame.size + Vector2(32, 88))
	frame.scale = Vector2.ONE * minf(1.0, minf(available.x, available.y))
