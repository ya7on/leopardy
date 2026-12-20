class_name Supabase
extends Node
## Owns the Supabase client for one project.

var auth: SupabaseAuth
var functions: SupabaseFunctions

var _http := Http.new()
var _url: String
var _publishable_key: String


func _init(url: String, publishable_key: String) -> void:
	_url = url.trim_suffix("/")
	_publishable_key = publishable_key
	add_child(_http)
	auth = SupabaseAuth.new(self)
	functions = SupabaseFunctions.new(self)


## Posts JSON to this project, optionally requiring the current user's session.
func post(path: String, body: Dictionary, require_session: bool = false) -> Dictionary:
	var headers := PackedStringArray(
		["Content-Type: application/json", "apikey: " + _publishable_key]
	)
	if require_session:
		if auth.session.is_empty():
			return _failure("NO_SESSION")
		headers.append("Authorization: Bearer " + auth.session.access_token)

	var response := await _http.request(
		_url + path, HTTPClient.METHOD_POST, headers, JSON.stringify(body)
	)
	if response.error:
		return _failure(response.error)

	var status: int = response.status
	var data: Variant = JSON.parse_string(response.data.get_string_from_utf8())
	if not data is Dictionary:
		return _failure("INVALID_RESPONSE", status)
	if status >= 200 and status < 300:
		return {"data": data, "error": null, "status": status}

	var code: Variant = data.get("error_code", data.get("code"))
	var message: Variant = data.get("message", data.get("msg"))
	return _failure(
		code if code is String else "HTTP_ERROR", status, message if message is String else ""
	)


func _failure(code: String, status: int = 0, message: String = "") -> Dictionary:
	return {"data": null, "error": {"code": code, "message": message}, "status": status}
