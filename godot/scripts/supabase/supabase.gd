class_name Supabase
extends Node
## Owns the Supabase client for one project.

var auth: SupabaseAuth
var functions: SupabaseFunctions
var realtime: SupabaseRealtime

var _http := Http.new()
var _url: String
var _publishable_key: String


func _init(url: String, publishable_key: String) -> void:
	_url = url.trim_suffix("/")
	_publishable_key = publishable_key
	add_child(_http)
	auth = SupabaseAuth.new(self)
	functions = SupabaseFunctions.new(self)
	realtime = SupabaseRealtime.new(_url, _publishable_key, auth)
	add_child(realtime)


## Posts JSON with the current access token when signed in.
func post(path: String, body: Dictionary) -> Dictionary:
	var headers := PackedStringArray(
		["Content-Type: application/json", "apikey: " + _publishable_key]
	)
	if not auth.session.is_empty():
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
	return {"data": null, "error": data, "status": status}


func _failure(code: String, status: int = 0) -> Dictionary:
	return {"data": null, "error": {"code": code, "message": ""}, "status": status}
