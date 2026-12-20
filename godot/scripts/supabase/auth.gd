class_name SupabaseAuth
extends RefCounted
## Keeps the session in memory and optionally saves only its refresh token.

## Emitted after password sign-in or session restoration.
signal signed_in

## Distinguishes rejected credentials from other sign-in failures.
enum SignInResult { SUCCESS, INVALID_CREDENTIALS, FAILED }

var session: Dictionary = {}

var _supabase: Supabase
var _token_path: String


func _init(supabase: Supabase, url: String) -> void:
	_supabase = supabase
	_token_path = "user://auth-%s.token" % url.sha256_text()


## Exchanges an email and password for a session without persisting credentials.
func sign_in(email: String, password: String, remember: bool) -> SignInResult:
	var body := {"email": email, "password": password}
	var result := await _supabase.post("/auth/v1/token?grant_type=password", body)
	if result.status == 400 and result.error.get("error_code") == "invalid_credentials":
		return SignInResult.INVALID_CREDENTIALS
	return _accept_session(result, remember)


## Exchanges the saved token once at startup. Keep it on transient failures.
func restore_session() -> void:
	if not FileAccess.file_exists(_token_path):
		return
	var body := {"refresh_token": FileAccess.get_file_as_string(_token_path)}
	var result := await _supabase.post("/auth/v1/token?grant_type=refresh_token", body)
	if result.status in [400, 401, 403]:
		_forget_token()
	else:
		_accept_session(result, true)


func _accept_session(result: Dictionary, remember: bool) -> SignInResult:
	if result.status != 200 or result.error:
		return SignInResult.FAILED

	var access: Variant = result.data.get("access_token")
	var refresh: Variant = result.data.get("refresh_token")
	if not access is String or access.is_empty():
		return SignInResult.FAILED
	if remember:
		if not refresh is String or refresh.is_empty():
			return SignInResult.FAILED
		var file := FileAccess.open(_token_path, FileAccess.WRITE)
		if not file or not file.store_string(refresh):
			push_warning("Could not save the refresh token.")
	else:
		_forget_token()

	session = result.data
	signed_in.emit()
	return SignInResult.SUCCESS


func _forget_token() -> void:
	if FileAccess.file_exists(_token_path) and DirAccess.remove_absolute(_token_path) != OK:
		push_warning("Could not remove the refresh token.")
