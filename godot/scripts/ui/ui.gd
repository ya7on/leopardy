extends CanvasLayer
## Shared loading overlay and FIFO queue for modal errors.

@export_category("Overlays")
@export var loading: ColorRect
@export var error_popup_scene: PackedScene

var _errors: Array[String] = []
var _popup: ErrorPopup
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
	if _popup or _errors.is_empty():
		return

	_popup = error_popup_scene.instantiate()
	_popup.closed.connect(_on_popup_closed)
	add_child(_popup)
	_popup.show_error(_errors.pop_front())


func _on_popup_closed() -> void:
	remove_child(_popup)
	_popup.queue_free()
	_popup = null
	_show_next()
