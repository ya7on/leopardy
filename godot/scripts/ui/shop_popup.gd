class_name ShopPopup
extends ModalPopup
## This window sends a purchase request for the selected item.


func _on_item_selected(item_id: String) -> void:
	if not is_visible_in_tree():
		return

	var body := {"gameId": GameState.game.id, "itemId": item_id}
	hide()
	UI.show_loading()
	var result := await Supabase.functions.invoke("buy-item", body)
	UI.hide_loading()
	if result.error != null:
		close()
		UI.show_error("GAME_BUY_ITEM_FAILED")
		return

	GameState.upsert_player(Player.new(result.data.player))
	GameState.upsert_inventory_item(InventoryItem.new(result.data.item))
	close()
