class_name InventoryItem
extends RefCounted
## The model gives the ID of one copy and the ID of its catalog item.

var id: String
var item_id: String


func _init(data: Dictionary) -> void:
	id = data.id
	item_id = data.itemId
