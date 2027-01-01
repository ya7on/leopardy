class_name InventoryPopup
extends ModalPopup
## This window shows the inventory or the players in the game.

@export var close_button: Button
@export var inventory_view: InventoryView
@export var player_selection_view: PlayerSelectionView

var _inventory_item_id: String
var _target_mode: String


func _ready() -> void:
	GameState.inventory_item_updated.connect(_on_inventory_item_updated)


func _on_inventory_item_updated(_previous: InventoryItem, _current: InventoryItem) -> void:
	inventory_view.refresh()
	if player_selection_view.visible and _inventory_item_id not in GameState.inventory:
		_back()


func _back() -> void:
	if inventory_view.visible:
		close()
		return
	player_selection_view.hide()
	inventory_view.show()
	close_button.text = "POPUP_CLOSE"


func _on_item_selected(inventory_item_id: String) -> void:
	if inventory_item_id not in GameState.inventory:
		return
	var copy := GameState.inventory[inventory_item_id]
	var item := GameState.items[copy.item_id]
	match item.target_mode:
		"other_player", "any_player":
			_target_mode = item.target_mode
			player_selection_view.select_targets(item)
			close_button.text = "INVENTORY_BACK"
			_inventory_item_id = inventory_item_id
			inventory_view.hide()
			player_selection_view.show()


func _on_player_selected(player_id: String) -> void:
	var body := {
		"gameId": GameState.game.id,
		"inventoryItemId": _inventory_item_id,
		"target": {"mode": _target_mode, "playerId": player_id},
	}
	hide()
	UI.show_loading()
	var result := await Supabase.functions.invoke("use-item", body)
	UI.hide_loading()
	close()
	if result.error != null:
		UI.show_error("GAME_USE_ITEM_FAILED")
