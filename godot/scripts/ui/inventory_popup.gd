class_name InventoryPopup
extends Panel
## This modal window has an empty area for inventory items.

## The window emits this signal when the player selects Close.
signal closed

@export_category("UI")
@export var close_button: Button


## This method shows the window and gives the Close button keyboard focus.
func open() -> void:
	show()
	close_button.grab_focus()


func _close() -> void:
	hide()
	closed.emit()
