extends CanvasLayer
## This autoload controls the load overlay and the FIFO queue for modal errors.

@export_category("Overlays")
@export var loading: ColorRect
@export var error_popup_scene: PackedScene

var _errors: Array[String] = []
var _popup: ErrorPopup
var _loading_count := 0


## The UI shows the localized error after the user closes all previous messages.
func show_error(message: String) -> void:
	_errors.append(message)
	_show_next()


## The UI shows the spinner while the load count is more than 0.
func show_loading() -> void:
	_loading_count += 1
	loading.show()


## The method decreases the load count to a minimum of 0. At 0, it hides the spinner.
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
	_popup = null
	_show_next()
