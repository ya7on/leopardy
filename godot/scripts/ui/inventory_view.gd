class_name InventoryView
extends VBoxContainer
## This view has one card for each type of item in the inventory.

## The signal gives the ID of the selected copy.
signal item_selected(inventory_item_id: String)

const PAGE_SIZE := 3

@export var pages: HBoxContainer
@export var number: Label
@export var item_card_scene: PackedScene
@export var items: HBoxContainer
@export var message_label: Label

var _current := 0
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
			card.action.text = (
				"INVENTORY_APPLY" if item.target_mode == "self" else "INVENTORY_CHOOSE"
			)
			if item.target_mode == "other_player" and GameState.players.size() == 1:
				card.action.disabled = true
				card.action.text = "PLAYER_PICKER_EMPTY"
			card.action.pressed.connect(func() -> void: item_selected.emit(copy.id))
			items.add_child(card)
		_cards[item.id].title.text = tr("ITEM_" + item.kind.to_upper()) + "  ×%d" % counts[item.id]
	_page(0)


func _page(direction: int) -> void:
	var count := maxi(1, ceili(float(_cards.size()) / PAGE_SIZE))
	_current = posmod(_current + direction, count)
	pages.visible = count > 1
	number.text = "%d / %d" % [_current + 1, count]
	var first := _current * PAGE_SIZE
	var shown := mini(PAGE_SIZE, _cards.size() - first)
	for index in _cards.size():
		var card: ItemCard = _cards.values()[index]
		card.visible = index >= first and index < first + shown
		if card.visible:
			card.deal((index - first - (shown - 1) / 2.0) * 4.0)
