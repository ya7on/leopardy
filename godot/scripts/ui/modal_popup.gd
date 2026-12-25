class_name ModalPopup
extends Panel
## This window has one button that closes it.

## The window emits this signal when the user closes it.
signal closed


## This method shows the window.
func open() -> void:
	show()


## This method hides the window and emits [signal closed].
func close() -> void:
	hide()
	closed.emit()
