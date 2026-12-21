extends CanvasLayer
## Shared loading overlay and FIFO queue for modal errors.

@export_category("Overlays")
@export var loading: ColorRect
@export var error_popup_scene: PackedScene

var _errors: Array[String] = []
var _popup: ErrorPopup
var _previous_focus: Control
var _loading_count := 0


## Shows a localized error as soon as earlier errors have been dismissed.
func show_error(message: String) -> void:
	_errors.append(message)
	_show_next()


## Keeps the spinner visible until each caller finishes loading.
func show_loading() -> void:
	_loading_count += 1
	loading.show()


## Finishes one loading operation.
func hide_loading() -> void:
	_loading_count = maxi(0, _loading_count - 1)
	if _loading_count == 0:
		loading.hide()


func _show_next() -> void:
	if _popup:
		return
	if _errors.is_empty():
		if is_instance_valid(_previous_focus) and _previous_focus.is_visible_in_tree():
			_previous_focus.grab_focus()
		_previous_focus = null
		return

	if not _previous_focus:
		_previous_focus = get_viewport().gui_get_focus_owner()
	_popup = error_popup_scene.instantiate()
	_popup.hidden.connect(_popup.queue_free)
	_popup.tree_exited.connect(_on_popup_closed)
	add_child(_popup)
	_popup.show_error(_errors.pop_front())


func _on_popup_closed() -> void:
	_popup = null
	if is_inside_tree():
		_show_next()
