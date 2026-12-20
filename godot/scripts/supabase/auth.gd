class_name SupabaseAuth
extends RefCounted
## Keeps the session in memory and optionally saves only its refresh token.

## Emitted after password sign-in or session restoration.
signal signed_in

## Distinguishes rejected credentials from other sign-in failures.
enum SignInResult { SUCCESS, INVALID_CREDENTIALS, FAILED }

var session: Dictionary = {}

var _supabase: Supabase
var _storage := TokenStorage.new()


func _init(supabase: Supabase) -> void:
	_supabase = supabase


## Exchanges an email and password for a session without persisting credentials.
func sign_in(email: String, password: String, remember: bool) -> SignInResult:
	var body := {"email": email, "password": password}
	var result := await _supabase.post("/auth/v1/token?grant_type=password", body)
	if result.status == 400 and result.error.get("error_code") == "invalid_credentials":
		return SignInResult.INVALID_CREDENTIALS
	if result.status != 200 or result.error != null:
		return SignInResult.FAILED
	return _set_session(result.data, remember)


## Exchanges the saved token once at startup. Keep it on transient failures.
func restore_session() -> void:
	var token := _storage.load_token()
	if token.is_empty():
		return

	var body := {"refresh_token": token}
	var result := await _supabase.post("/auth/v1/token?grant_type=refresh_token", body)
	if result.status in [400, 401, 403]:
		_storage.clear_token()
	elif result.status == 200 and result.error == null:
		_set_session(result.data, true)


func _set_session(data: Dictionary, remember: bool) -> SignInResult:
	var access: Variant = data.get("access_token")
	var refresh: Variant = data.get("refresh_token")
	if not access is String or access.is_empty():
		return SignInResult.FAILED
	if remember and (not refresh is String or refresh.is_empty()):
		return SignInResult.FAILED

	session = data
	if remember:
		_storage.save_token(refresh)
	else:
		_storage.clear_token()

	signed_in.emit()
	return SignInResult.SUCCESS
