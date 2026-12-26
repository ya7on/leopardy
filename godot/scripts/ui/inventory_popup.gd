class_name InventoryPopup
extends ModalPopup
## This window shows the inventory or the other players in the game.

@export var inventory_view: InventoryView
@export var player_selection_view: PlayerSelectionView

var _inventory_item_id: String


func _ready() -> void:
	GameState.inventory_item_updated.connect(_on_inventory_item_updated)


func _on_inventory_item_updated(previous: InventoryItem, current: InventoryItem) -> void:
	inventory_view.refresh()
	if current == null and previous.id == _inventory_item_id:
		_inventory_item_id = ""
		player_selection_view.hide()
		inventory_view.show()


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
	hide()
	UI.show_loading()
	var result := await Supabase.functions.invoke("use-item", body)
	UI.hide_loading()
	close()
	if result.error != null:
		UI.show_error("GAME_USE_ITEM_FAILED")
