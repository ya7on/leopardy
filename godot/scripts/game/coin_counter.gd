class_name CoinCounter
extends HBoxContainer
## Displays the signed-in player's coins in the corner of the board.

var _target := -1
var _displayed := 0
var _count: Tween

@onready var _amount: Label = $Amount


## Shows the first balance immediately and counts from the visible amount on changes.
func show_balance(coins: int) -> void:
	if coins == _target:
		return
	_target = coins
	if not visible:
		_set_amount(coins)
		show()
		return

	if _count:
		_count.kill()
	var duration := clampf(absi(coins - _displayed) * 0.1, 0.15, 0.9)
	_count = create_tween()
	_count.tween_method(_set_amount, float(_displayed), float(coins), duration)


func _set_amount(value: float) -> void:
	_displayed = roundi(value)
	_amount.text = str(_displayed)
