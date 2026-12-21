extends CanvasLayer
## Shared loading overlay and FIFO queue for modal errors.

@export_category("Overlays")
@export var loading: ColorRect
@export var error_popup: ErrorPopup

var _errors: Array[String] = []
var _loading_count := 0
var _previous_focus: Control


func _input(event: InputEvent) -> void:
	if not loading.visible and not error_popup.visible:
		return
	if event is InputEventKey or event is InputEventJoypadButton or event is InputEventJoypadMotion:
		if not error_popup.visible or not event.is_action("ui_accept"):
			get_viewport().set_input_as_handled()


## Shows a localized error as soon as earlier errors have been dismissed.
func show_error(message: String) -> void:
	_errors.append(message)
	if _errors.size() > 1:
		return
	_previous_focus = get_viewport().gui_get_focus_owner()
	error_popup.show_error(message)


## Keeps the spinner visible until each caller finishes loading.
func show_loading() -> void:
	_loading_count += 1
	loading.show()


## Finishes one loading operation.
func hide_loading() -> void:
	_loading_count = maxi(0, _loading_count - 1)
	if _loading_count == 0:
		loading.hide()


func _on_error_popup_hidden() -> void:
	# Wait for the previous popup to release focus before showing the next one.
	_errors.pop_front()
	if not _errors.is_empty():
		error_popup.show_error(_errors.front())
		return
	if is_instance_valid(_previous_focus) and _previous_focus.is_visible_in_tree():
		_previous_focus.grab_focus()
	_previous_focus = null
