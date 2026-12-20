class_name SupabaseAuth
extends HTTPRequest
## Signs in with Supabase Auth and keeps the session in memory.

signal signed_in

## Distinguishes rejected credentials from other sign-in failures.
enum SignInResult { SUCCESS, INVALID_CREDENTIALS, FAILED }

var session: Dictionary = {}

var _endpoint: String
var _headers: PackedStringArray


func _init(url: String, publishable_key: String) -> void:
	_endpoint = url.trim_suffix("/") + "/auth/v1/token?grant_type=password"
	_headers = PackedStringArray(["Content-Type: application/json", "apikey: " + publishable_key])
	timeout = 15.0
	max_redirects = 0


## Exchanges an email and password for a session without persisting credentials.
func sign_in(email: String, password: String) -> SignInResult:
	session = {}
	var body := JSON.stringify({"email": email, "password": password})
	if request(_endpoint, _headers, HTTPClient.METHOD_POST, body) != OK:
		return SignInResult.FAILED

	var response: Array = await request_completed
	if response[0] != RESULT_SUCCESS:
		return SignInResult.FAILED

	var status: int = response[1]
	var data: Variant = JSON.parse_string(response[3].get_string_from_utf8())
	match data:
		{"error_code": "invalid_credentials", ..} when status == 400:
			return SignInResult.INVALID_CREDENTIALS
		{"access_token": var token, ..} when status == 200 and token is String and token != "":
			session = data
			signed_in.emit()
			return SignInResult.SUCCESS
	return SignInResult.FAILED
