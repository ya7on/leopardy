class_name GetMeResponse
extends RefCounted
## The signed-in user's identity and grants.

var id: String
var roles: Array[String] = []
var permissions: Array[String] = []


func _init(data: Dictionary) -> void:
	id = data.id
	roles.assign(data.roles)
	permissions.assign(data.permissions)
