class_name Item
extends RefCounted
## The model gives the ID, type, target mode and price of one catalog item.

var id: String
var kind: String
var target_mode: String
var price: Variant


func _init(data: Dictionary) -> void:
	id = data.id
	kind = data.kind
	target_mode = data.targetMode
	price = int(data.price) if data.price != null else null
