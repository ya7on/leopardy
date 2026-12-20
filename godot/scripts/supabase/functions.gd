class_name SupabaseFunctions
extends Node
## Invokes Supabase Edge Functions with the current session.

var _endpoint: String
var _publishable_key: String
var _auth: SupabaseAuth


func _init(url: String, publishable_key: String, auth: SupabaseAuth) -> void:
	_endpoint = url.trim_suffix("/") + "/functions/v1/"
	_publishable_key = publishable_key
	_auth = auth


## Returns the HTTP status and JSON body, or an empty dictionary without a response.
func invoke(function_name: String) -> Dictionary:
	if _auth.session.is_empty():
		return {}

	var headers := PackedStringArray(
		[
			"Content-Type: application/json",
			"apikey: " + _publishable_key,
			"Authorization: Bearer " + _auth.session.access_token,
		]
	)
	var http := HTTPRequest.new()
	http.timeout = 15.0
	http.max_redirects = 0
	add_child(http)
	if http.request(_endpoint + function_name, headers, HTTPClient.METHOD_POST, "{}") != OK:
		http.queue_free()
		return {}

	var response: Array = await http.request_completed
	http.queue_free()
	if response[0] != HTTPRequest.RESULT_SUCCESS:
		return {}
	return {"status": response[1], "body": JSON.parse_string(response[3].get_string_from_utf8())}
