class_name ItemCard
extends Control
## The card shows the item and the available action.

@export var model: ItemPreview
@export var paper: PanelContainer
@export var title: Label
@export var stamp: Label
@export var description: Label
@export var action: Button


## The shop and the inventory use the same item data.
func display(item: Item) -> void:
	model.display(item.kind)
	title.text = "ITEM_" + item.kind.to_upper()
	description.text = "HELP_" + item.kind.to_upper()
	stamp.text = (
		{
			"magnet": "+5",
			"cursed_dice": "1–3",
			"golden_dice": "4–6",
			"penalty": "−5",
			"birthday": "+3",
			"redistribution": "="
		}
		. get(item.kind, "")
	)


## The bottom of the card stays at the center of rotation.
func deal(angle: float) -> void:
	var tween := create_tween().set_parallel(true)
	tween.set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tween.tween_property(paper, "rotation_degrees", angle, 0.24).from(0.0)
	tween.tween_property(paper, "position:y", 0.0, 0.24).from(80.0)
