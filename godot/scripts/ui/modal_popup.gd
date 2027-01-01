class_name ModalPopup
extends Panel
## This window has one button that closes it.

## The window emits this signal when the user closes it.
signal closed


## This method shows the window.
func open() -> void:
	show()
	create_tween().tween_property(self, "modulate:a", 1.0, 0.14).from(0.0)


func _unhandled_input(event: InputEvent) -> void:
	if visible and event.is_action_pressed("ui_cancel"):
		get_viewport().set_input_as_handled()
		close()


## This method hides the window and emits [signal closed].
func close() -> void:
	hide()
	closed.emit()
