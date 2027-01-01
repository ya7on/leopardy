class_name InventoryView
extends VBoxContainer
## This view shows one button for each copy in the inventory of the player.

## The signal gives the ID of the selected copy.
signal item_selected(inventory_item_id: String)

@export var item_card_scene: PackedScene

@export var items: VBoxContainer
@export var message_label: Label

var _cards: Array[Button] = []


func _ready() -> void:
	refresh()


## The view shows one button for each copy in the current inventory.
func refresh() -> void:
	for card in _cards:
		card.queue_free()
	_cards.clear()

	message_label.visible = GameState.inventory.is_empty()
	for copy: InventoryItem in GameState.inventory.values():
		var item := GameState.items[copy.item_id]
		var card: Button = item_card_scene.instantiate()
		card.text = tr("ITEM_" + item.kind.to_upper())
		card.text += "\n" + tr("HELP_" + item.kind.to_upper())
		card.pressed.connect(func() -> void: item_selected.emit(copy.id))
		items.add_child(card)
		_cards.append(card)
