class_name InventoryPopup
extends ColorRect
## Shows one button per inventory copy and confirms the selected copy.

@export var slot_scene: PackedScene

var _state: GameState
var _request := 0
var _selected: Button
var _copy_id: String

@onready var _grid: GridContainer = %Grid
@onready var _icons: Dictionary[String, Texture2D] = {
	"banana": $Banana.get_texture(),
	"magnet": $Magnet.get_texture(),
}


## Refreshes the contents every time the player opens the inventory.
func open(state: GameState) -> void:
	_state = state
	$Confirm.hide()
	$Frame.focus_behavior_recursive = Control.FOCUS_BEHAVIOR_INHERITED
	show()
	_load_inventory()


func _load_inventory() -> void:
	_request += 1
	var request := _request
	for slot in _grid.get_children():
		_grid.remove_child(slot)
		slot.queue_free()
	%Scroll.hide()
	%Retry.hide()
	%Message.text = "INVENTORY_LOADING"
	%Message.show()
	%Close.grab_focus()

	var result := await _state.load_inventory()
	if request != _request or not visible:
		return
	if result.is_empty():
		%Message.text = "INVENTORY_FAILED"
		%Retry.show()
		%Retry.grab_focus()
		return
	if result.items.is_empty():
		%Message.text = "INVENTORY_EMPTY"
		return

	for item in result.items:
		var slot: Button = slot_scene.instantiate()
		slot.get_node("Image").texture = _icons[item.kind]
		slot.get_node("Name").text = "ITEM_" + item.kind.to_upper()
		slot.pressed.connect(_select.bind(slot, item.id))
		_grid.add_child(slot)
	%Message.hide()
	%Scroll.scroll_vertical = 0
	%Scroll.show()
	_grid.get_child(0).grab_focus()


func _select(slot: Button, copy_id: String) -> void:
	if $Confirm.visible:
		return
	_selected = slot
	_copy_id = copy_id
	%Preview.texture = slot.get_node("Image").texture
	$Frame.focus_behavior_recursive = Control.FOCUS_BEHAVIOR_DISABLED
	$Confirm.show()
	%No.grab_focus()


func _on_no_pressed() -> void:
	$Confirm.hide()
	$Frame.focus_behavior_recursive = Control.FOCUS_BEHAVIOR_INHERITED
	_selected.grab_focus()


func _on_yes_pressed() -> void:
	if not $Confirm.is_visible_in_tree():
		return
	hide()
	_state.use_item(_copy_id)


func _on_resized() -> void:
	for frame: Control in [$Frame, $Confirm/Frame]:
		frame.pivot_offset = frame.size / 2.0
		var available := size / (frame.size + Vector2(32, 88))
		frame.scale = Vector2.ONE * minf(1.0, minf(available.x, available.y))
