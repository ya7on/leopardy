class_name SupabaseFunctions
extends RefCounted
## Invokes Supabase Edge Functions with the current session.

var _http: SupabaseHttp
var _auth: SupabaseAuth


func _init(http: SupabaseHttp, auth: SupabaseAuth) -> void:
	_http = http
	_auth = auth


## Returns data, error and status for the signed-in user's request.
func invoke(function_name: String) -> Dictionary:
	if _auth.session.is_empty():
		return SupabaseHttp.failure("NO_SESSION")
	return await _http.post("/functions/v1/" + function_name, {}, _auth.session.access_token)
