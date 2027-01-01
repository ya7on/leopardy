class_name InventoryView
extends VBoxContainer
## This view has one card for each type of item in the inventory.

## The signal gives the ID of the selected copy.
signal item_selected(inventory_item_id: String)

@export var item_card_scene: PackedScene
@export var items: HBoxContainer
@export var message_label: Label

var _cards: Dictionary[String, ItemCard] = {}


func _ready() -> void:
	refresh()


## The action uses the first available copy of the item.
func refresh() -> void:
	for card: ItemCard in _cards.values():
		card.queue_free()
	_cards.clear()
	message_label.visible = GameState.inventory.is_empty()
	var counts: Dictionary[String, int] = {}
	for copy: InventoryItem in GameState.inventory.values():
		var item := GameState.items[copy.item_id]
		counts[item.id] = counts.get(item.id, 0) + 1
		if item.id not in _cards:
			var card: ItemCard = item_card_scene.instantiate()
			_cards[item.id] = card
			card.display(item)
			card.action.text = "INVENTORY_CHOOSE"
			if item.target_mode == "other_player" and GameState.players.size() == 1:
				card.action.disabled = true
				card.action.text = "PLAYER_PICKER_EMPTY"
			card.action.pressed.connect(func() -> void: item_selected.emit(copy.id))
			items.add_child(card)
		_cards[item.id].title.text = tr("ITEM_" + item.kind.to_upper()) + "  ×%d" % counts[item.id]
	for index in _cards.size():
		var card: ItemCard = _cards.values()[index]
		card.deal((index - (_cards.size() - 1) / 2.0) * 8.0)
