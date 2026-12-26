class_name User
extends RefCounted
## The model gives the Auth user ID and display name of one account.

var id: String
var display_name: String


func _init(data: Dictionary) -> void:
	id = data.id
	display_name = data.displayName
