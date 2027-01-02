class_name InventoryPopup
extends ModalPopup
## This window shows the inventory or the players in the game.

## The screen selects the board camera while the player selects a pawn.
signal targeting(active: bool)

@export var sidebar: ScrollContainer
@export var hand: VBoxContainer
@export var pins: Control
@export var inventory_view: InventoryView
@export var player_selection_view: PlayerSelectionView

var _inventory_item_id: String
var _target_mode: String


func _ready() -> void:
	GameState.inventory_item_updated.connect(_on_inventory_item_updated)


func _on_inventory_item_updated(_previous: InventoryItem, _current: InventoryItem) -> void:
	inventory_view.refresh()
	if sidebar.visible and visible and _inventory_item_id not in GameState.inventory:
		_back()


func _back() -> void:
	if hand.visible:
		close()
		return
	player_selection_view.hide()
	sidebar.hide()
	hand.show()
	player_selection_view.clear_markers()
	theme_type_variation = &"Panel"
	targeting.emit(false)


func close() -> void:
	if sidebar.visible:
		_back()
	super.close()


func _on_item_selected(inventory_item_id: String) -> void:
	if inventory_item_id not in GameState.inventory:
		return
	var copy := GameState.inventory[inventory_item_id]
	var item := GameState.items[copy.item_id]
	_inventory_item_id = inventory_item_id
	match item.target_mode:
		"self":
			_use({"mode": "self"})
		"other_player", "any_player":
			_target_mode = item.target_mode
			player_selection_view.select_targets(item)
			hand.hide()
			sidebar.show()
			player_selection_view.show()
			theme_type_variation = &"TargetLayer"
			targeting.emit(true)


func _on_player_selected(player_id: String) -> void:
	_back()
	_use({"mode": _target_mode, "playerId": player_id})


func _use(target: Dictionary) -> void:
	var body := {
		"gameId": GameState.game.id,
		"inventoryItemId": _inventory_item_id,
		"target": target,
	}
	hide()
	UI.show_loading()
	var result := await Supabase.functions.invoke("use-item", body)
	UI.hide_loading()
	close()
	if result.error != null:
		UI.show_error("GAME_USE_ITEM_FAILED")
