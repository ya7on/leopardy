class_name SupabaseAuth
extends HTTPRequest
## Signs in with Supabase Auth and keeps the session in memory.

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
	var error := request(_endpoint, _headers, HTTPClient.METHOD_POST, body)
	if error != OK:
		return SignInResult.FAILED

	var response: Array = await request_completed
	if response[0] != RESULT_SUCCESS:
		return SignInResult.FAILED

	var status: int = response[1]
	var bytes: PackedByteArray = response[3]
	var json := JSON.new()
	if json.parse(bytes.get_string_from_utf8()) != OK or not json.data is Dictionary:
		return SignInResult.FAILED

	var data: Dictionary = json.data
	if status == 400 and data.get("error_code") == "invalid_credentials":
		return SignInResult.INVALID_CREDENTIALS
	var token: Variant = data.get("access_token")
	if status != 200 or not token is String or token.is_empty():
		return SignInResult.FAILED

	session = data
	return SignInResult.SUCCESS
