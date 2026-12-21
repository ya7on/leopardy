class_name ErrorPopup
extends ColorRect
## Modal error message dismissed by the confirm button or the accept action.

## Emitted when the user dismisses the error.
signal closed


func _input(event: InputEvent) -> void:
	if not is_visible_in_tree():
		return
	if event is InputEventKey or event is InputEventJoypadButton or event is InputEventJoypadMotion:
		get_viewport().set_input_as_handled()
		if event.is_action_pressed("ui_accept"):
			_close()


## Display a localized error over the current screen.
func show_error(message: String) -> void:
	%Message.text = message
	show()
	%Confirm.grab_focus()


func _close() -> void:
	hide()
	closed.emit()


func _on_resized() -> void:
	var frame: Control = $Frame
	frame.pivot_offset = frame.size / 2.0
	var available := size / (frame.size + Vector2(32, 88))
	frame.scale = Vector2.ONE * minf(1.0, minf(available.x, available.y))
