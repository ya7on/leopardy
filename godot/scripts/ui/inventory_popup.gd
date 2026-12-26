class_name InventoryPopup
extends ModalPopup
## This window shows one button for each copy in the inventory of the player.

@export var item_card_scene: PackedScene

@export var items: VBoxContainer
@export var message_label: Label


func _ready() -> void:
	message_label.visible = GameState.inventory.is_empty()
	for copy: InventoryItem in GameState.inventory.values():
		var item := GameState.items[copy.item_id]
		var card: Button = item_card_scene.instantiate()
		card.text = tr("ITEM_" + item.kind.to_upper())
		if item.target_mode == "other_player":
			card.pressed.connect(_select_player.bind(copy.id))
		items.add_child(card)


func _select_player(inventory_item_id: String) -> void:
	UI.show_player_picker(inventory_item_id)
	close()
