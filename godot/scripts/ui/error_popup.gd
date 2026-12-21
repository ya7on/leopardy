class_name ErrorPopup
extends ColorRect
## Modal error message dismissed by the confirm button or the accept action.

## Emitted when the user dismisses the error.
signal closed


## Display a localized error over the current screen.
func show_error(message: String) -> void:
	%Message.text = message
	show()
	%Confirm.grab_focus()


func _close() -> void:
	closed.emit()
	queue_free()
