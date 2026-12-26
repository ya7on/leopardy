class_name User
extends RefCounted
## The model gives the Auth user ID and username of one account.

var id: String
var username: String


func _init(data: Dictionary) -> void:
	id = data.id
	username = data.username
