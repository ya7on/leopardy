class_name InventoryPopup
extends ModalPopup
## This window shows the inventory or the other players in the game.

@export var inventory_view: InventoryView
@export var player_selection_view: PlayerSelectionView
@export var close_button: Button

var _inventory_item_id: String


func _on_item_selected(inventory_item_id: String) -> void:
	var copy := GameState.inventory[inventory_item_id]
	var item := GameState.items[copy.item_id]
	match item.target_mode:
		"other_player":
			_inventory_item_id = inventory_item_id
			inventory_view.hide()
			player_selection_view.show()


func _on_player_selected(player_id: String) -> void:
	var body := {
		"gameId": GameState.game.id,
		"inventoryItemId": _inventory_item_id,
		"target": {"mode": "other_player", "playerId": player_id},
	}
	close_button.disabled = true
	var result := await Supabase.functions.invoke("use-item", body)
	close()
	if result.error != null:
		UI.show_error("GAME_USE_ITEM_FAILED")
