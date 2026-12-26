class_name ShopView
extends VBoxContainer
## This view shows the name and price of each catalog item that has a price.

@export var item_card_scene: PackedScene

@export var items: VBoxContainer
@export var message_label: Label


func _ready() -> void:
	for item: Item in GameState.items.values():
		if item.price == null:
			continue

		var card: Button = item_card_scene.instantiate()
		var item_name := tr("ITEM_" + item.kind.to_upper())
		var format_key := "SHOP_ITEM_ONE" if item.price == 1 else "SHOP_ITEM"
		card.text = tr(format_key) % [item_name, item.price]
		card.disabled = true
		items.add_child(card)
		message_label.hide()
