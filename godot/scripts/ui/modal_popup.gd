class_name ModalPopup
extends Panel
## This window has one button that closes it.

## The window emits this signal when the user closes it.
signal closed

@export_category("UI")
@export var close_button: Button


## This method shows the window and gives the button keyboard focus.
func open() -> void:
	show()
	close_button.grab_focus()


## This method hides the window and emits [signal closed].
func close() -> void:
	hide()
	closed.emit()
