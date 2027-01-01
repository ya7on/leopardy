class_name ItemCard
extends PanelContainer
## The card shows the item and the available action.

@export var title: Label
@export var stamp: Label
@export var description: Label
@export var action: Button


## The shop and the inventory use the same item data.
func display(item: Item) -> void:
	title.text = "ITEM_" + item.kind.to_upper()
	description.text = "HELP_" + item.kind.to_upper()
	stamp.text = {"magnet": "+5", "cursed_dice": "1–3"}.get(item.kind, "")
