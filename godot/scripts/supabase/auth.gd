class_name SupabaseAuth
extends RefCounted
## Signs in with Supabase Auth and keeps the session in memory.

signal signed_in

## Distinguishes rejected credentials from other sign-in failures.
enum SignInResult { SUCCESS, INVALID_CREDENTIALS, FAILED }

var session: Dictionary = {}

var _supabase: Supabase


func _init(supabase: Supabase) -> void:
	_supabase = supabase


## Exchanges an email and password for a session without persisting credentials.
func sign_in(email: String, password: String) -> SignInResult:
	session = {}
	var body := {"email": email, "password": password}
	var result := await _supabase.post("/auth/v1/token?grant_type=password", body)
	if result.status == 400 and result.error.get("error_code") == "invalid_credentials":
		return SignInResult.INVALID_CREDENTIALS
	if result.status != 200 or result.error:
		return SignInResult.FAILED

	var token: Variant = result.data.get("access_token")
	if not token is String or token.is_empty():
		return SignInResult.FAILED
	session = result.data
	signed_in.emit()
	return SignInResult.SUCCESS
