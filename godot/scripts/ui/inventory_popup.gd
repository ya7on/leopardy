class_name InventoryPopup
extends ModalPopup
## This window shows the inventory or the other players in the game.

@export var scroll: ScrollContainer
@export var inventory_view: InventoryView
@export var player_selection_view: PlayerSelectionView

var _inventory_item_id: String


func _on_item_selected(inventory_item_id: String) -> void:
	_inventory_item_id = inventory_item_id
	inventory_view.hide()
	player_selection_view.show()
	scroll.scroll_vertical = 0


func _on_player_selected(player_id: String) -> void:
	var body := {
		"gameId": GameState.game.id,
		"inventoryItemId": _inventory_item_id,
		"target": {"mode": "other_player", "playerId": player_id},
	}
	Supabase.functions.invoke("use-item", body)
	close()
