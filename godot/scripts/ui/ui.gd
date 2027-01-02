extends CanvasLayer
## This autoload controls the load overlay and the FIFO queue for modal windows.

@export_category("Overlays")
@export var loading: Panel
@export var error_popup_scene: PackedScene
@export var inventory_popup_scene: PackedScene
@export var shop_popup_scene: PackedScene

var _queue: Array[ModalPopup] = []
var _loading_count := 0


## The UI puts the localized error in the queue.
func show_error(message: String) -> void:
	var popup: ErrorPopup = error_popup_scene.instantiate()
	popup.message_label.text = message
	_enqueue(popup)


## The UI puts the inventory window in the queue.
func show_inventory() -> InventoryPopup:
	var popup: InventoryPopup = inventory_popup_scene.instantiate()
	_enqueue(popup)
	return popup


## The UI puts the shop window in the queue.
func show_shop() -> ShopPopup:
	var popup: ShopPopup = shop_popup_scene.instantiate()
	_enqueue(popup)
	return popup


## A turn change closes the inventory. The shop can stay open during another turn.
func close_game_popup(keep_shop: bool = false) -> void:
	if _queue.is_empty():
		return
	var popup := _queue.front() as ModalPopup
	if popup.visible and (popup is InventoryPopup or (popup is ShopPopup and not keep_shop)):
		popup.close()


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
