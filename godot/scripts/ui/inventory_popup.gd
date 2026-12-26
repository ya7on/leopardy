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
		items.add_child(card)
