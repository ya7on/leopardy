extends CanvasLayer
## This autoload controls the load overlay and the FIFO queue for modal windows.

@export_category("Overlays")
@export var loading: Panel
@export var error_popup_scene: PackedScene
@export var inventory_popup_scene: PackedScene
@export var player_picker_popup_scene: PackedScene

var _queue: Array[ModalPopup] = []
var _loading_count := 0


## The UI puts the localized error in the queue.
func show_error(message: String) -> void:
	var popup: ErrorPopup = error_popup_scene.instantiate()
	popup.message_label.text = message
	_enqueue(popup)


## The UI puts the inventory window in the queue.
func show_inventory() -> void:
	var popup: InventoryPopup = inventory_popup_scene.instantiate()
	_enqueue(popup)


## The UI puts the player selection window in the queue for the selected copy.
func show_player_picker(inventory_item_id: String) -> void:
	var popup: PlayerPickerPopup = player_picker_popup_scene.instantiate()
	popup.inventory_item_id = inventory_item_id
	_enqueue(popup)


## This method adds 1 to the load count and shows the spinner.
func show_loading() -> void:
	_loading_count += 1
	loading.show()


## If the load count is more than 0, this method subtracts 1 from it.
## If the result is 0, the method hides the spinner.
func hide_loading() -> void:
	_loading_count = maxi(0, _loading_count - 1)
	if _loading_count == 0:
		loading.hide()


func _enqueue(popup: ModalPopup) -> void:
	_queue.append(popup)
	if _queue.size() > 1:
		return

	while not _queue.is_empty():
		var current := _queue[0]
		add_child(current)
		current.open()
		await current.closed
		_queue.pop_front()
		current.queue_free()
