class_name SupabaseHttp
extends Node
## Sends JSON requests to one Supabase project.

var _url: String
var _publishable_key: String


func _init(url: String, publishable_key: String) -> void:
	_url = url.trim_suffix("/")
	_publishable_key = publishable_key


## A status of zero means there was no HTTP response.
static func failure(code: String, status: int = 0, message: String = "") -> Dictionary:
	return {"data": null, "error": {"code": code, "message": message}, "status": status}


## Posts a JSON object and returns the response data or a Supabase error.
func post(path: String, body: Dictionary, token: String = "") -> Dictionary:
	var headers := PackedStringArray(
		["Content-Type: application/json", "apikey: " + _publishable_key]
	)
	if not token.is_empty():
		headers.append("Authorization: Bearer " + token)

	var http := HTTPRequest.new()
	http.timeout = 15.0
	http.max_redirects = 0
	add_child(http)
	var error := http.request(_url + path, headers, HTTPClient.METHOD_POST, JSON.stringify(body))
	if error != OK:
		http.queue_free()
		return failure("REQUEST_FAILED")

	var response: Array = await http.request_completed
	http.queue_free()
	if response[0] != HTTPRequest.RESULT_SUCCESS:
		return failure("NETWORK_ERROR")

	var status: int = response[1]
	var data: Variant = JSON.parse_string(response[3].get_string_from_utf8())
	if not data is Dictionary:
		return failure("INVALID_RESPONSE", status)
	if status >= 200 and status < 300:
		return {"data": data, "error": null, "status": status}

	var code: Variant = data.get("error_code", data.get("code"))
	var message: Variant = data.get("message", data.get("msg"))
	return failure(
		code if code is String else "HTTP_ERROR", status, message if message is String else ""
	)
