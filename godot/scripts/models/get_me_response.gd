class_name GetMeResponse
extends RefCounted
## The signed-in user's identity and grants.

var id: String
var roles: Array[String] = []
var permissions: Array[String] = []


## Reads a get-me response, returning null for an invalid payload.
static func from_dict(data: Variant) -> GetMeResponse:
	if not data is Dictionary or not data.get("id") is String:
		return null
	for key in ["roles", "permissions"]:
		if not data.get(key) is Array:
			return null
		for value in data[key]:
			if not value is String:
				return null

	var response := GetMeResponse.new()
	response.id = data.id
	response.roles.assign(data.roles)
	response.permissions.assign(data.permissions)
	return response
