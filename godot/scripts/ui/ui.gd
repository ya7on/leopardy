extends CanvasLayer
## Shared loading overlay and FIFO queue for modal errors.

@export_category("Overlays")
@export var loading: ColorRect
@export var error_popup_scene: PackedScene

var _errors: Array[String] = []
var _loading_count := 0


## Shows a localized error as soon as earlier errors have been dismissed.
func show_error(message: String) -> void:
	_errors.append(message)
	if _errors.size() > 1:
		return

	var previous_focus := get_viewport().gui_get_focus_owner()
	while not _errors.is_empty():
		var popup: ErrorPopup = error_popup_scene.instantiate()
		add_child(popup)
		popup.show_error(_errors.front())
		await popup.hidden
		popup.queue_free()
		await popup.tree_exited
		_errors.pop_front()

	if is_instance_valid(previous_focus) and previous_focus.is_visible_in_tree():
		previous_focus.grab_focus()


## Keeps the spinner visible until each caller finishes loading.
func show_loading() -> void:
	_loading_count += 1
	loading.show()


## Finishes one loading operation.
func hide_loading() -> void:
	_loading_count = maxi(0, _loading_count - 1)
	if _loading_count == 0:
		loading.hide()
