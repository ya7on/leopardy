class_name ErrorPopup
extends ColorRect
## The confirm button or the accept action closes this modal error message.

## The popup emits this signal when the user closes the message.
signal closed


## This method shows a localized error above the current screen.
func show_error(message: String) -> void:
	%Message.text = message
	show()
	%Confirm.grab_focus()


func _close() -> void:
	closed.emit()
	queue_free()
