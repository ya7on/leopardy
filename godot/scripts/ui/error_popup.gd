class_name ErrorPopup
extends Panel
## The confirm button or the accept action closes this modal error message.

## The popup emits this signal when the user closes the message.
signal closed

@export_category("UI")
@export var message_label: Label
@export var confirm_button: Button


## This method shows a localized error above the current screen.
func show_error(message: String) -> void:
	message_label.text = message
	show()
	confirm_button.grab_focus()


func _close() -> void:
	closed.emit()
	queue_free()
