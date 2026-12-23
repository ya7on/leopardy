class_name GetMeResponse
extends RefCounted
## The response contains the ID, roles and permissions of the current user.

var id: String
var roles: Array[String] = []
var permissions: Array[String] = []


func _init(data: Dictionary) -> void:
	id = data.id
	roles.assign(data.roles)
	permissions.assign(data.permissions)
