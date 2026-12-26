class_name Item
extends RefCounted
## The model gives the ID and type of one catalog item.

var id: String
var kind: String


func _init(data: Dictionary) -> void:
	id = data.id
	kind = data.kind
