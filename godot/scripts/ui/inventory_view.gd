class_name InventoryView
extends VBoxContainer
## This view shows one button for each copy in the inventory of the player.

## The signal gives the ID of the selected copy.
signal item_selected(inventory_item_id: String)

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
			card.pressed.connect(func() -> void: item_selected.emit(copy.id))
		items.add_child(card)
