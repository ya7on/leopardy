class_name ShopPopup
extends ModalPopup
## This window sends a purchase request for the selected item.


func _on_item_selected(item_id: String) -> void:
	var body := {"gameId": GameState.game.id, "itemId": item_id}
	hide()
	UI.show_loading()
	var result := await Supabase.functions.invoke("buy-item", body)
	UI.hide_loading()
	close()
	if result.error != null:
		UI.show_error("GAME_BUY_ITEM_FAILED")
