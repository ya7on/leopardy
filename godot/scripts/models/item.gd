class_name Item
extends RefCounted
## The model gives the ID, type and target mode of one catalog item.

var id: String
var kind: String
var target_mode: String


func _init(data: Dictionary) -> void:
	id = data.id
	kind = data.kind
	target_mode = data.targetMode
