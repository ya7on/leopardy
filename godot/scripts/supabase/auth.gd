class_name SupabaseAuth
extends RefCounted
## The client keeps the session in memory. It can save only the refresh token to disk.

## The client emits this signal after sign-in or session recovery.
signal signed_in

## The result is SUCCESS, INVALID_CREDENTIALS (HTTP 400 with invalid_credentials) or FAILED.
enum SignInResult { SUCCESS, INVALID_CREDENTIALS, FAILED }

var session: Dictionary = {}


## The client uses an email address and a password for sign-in. It does not save them to disk.
## After sign-in, the client tries to save the refresh token if [code]remember[/code] is true.
## If [code]remember[/code] is false, the client tries to remove the saved token after sign-in.
func sign_in(email: String, password: String, remember: bool) -> SignInResult:
	var body := {"email": email, "password": password}
	var result := await Supabase.post("/auth/v1/token?grant_type=password", body)
	if result.status == 400 and result.error.get("error_code") == "invalid_credentials":
		return SignInResult.INVALID_CREDENTIALS
	if result.status != 200 or result.error != null:
		return SignInResult.FAILED
	return _set_session(result.data, remember)


## The client sends only the display name for guest sign-in and tries to save the refresh token.
func sign_in_as_guest(display_name: String) -> SignInResult:
	var body := {"data": {"display_name": display_name}}
	var result := await Supabase.post("/auth/v1/signup", body)
	if result.status != 200 or result.error != null:
		return SignInResult.FAILED
	return _set_session(result.data, true)


## The method returns true only if the client restores the session with the saved token.
func restore_session() -> bool:
	var token := TokenStorage.load_token()
	if token.is_empty():
		return false

	var body := {"refresh_token": token}
	var result := await Supabase.post("/auth/v1/token?grant_type=refresh_token", body)
	if result.status == 200 and result.error == null:
		return _set_session(result.data, true) == SignInResult.SUCCESS
	if result.status in [400, 401, 403]:
		TokenStorage.clear_token()
	return false


func _set_session(data: Dictionary, remember: bool) -> SignInResult:
	var access: Variant = data.get("access_token")
	var refresh: Variant = data.get("refresh_token")
	if not access is String or access.is_empty():
		return SignInResult.FAILED
	if remember and (not refresh is String or refresh.is_empty()):
		return SignInResult.FAILED

	session = data
	if remember:
		TokenStorage.save_token(refresh)
	else:
		TokenStorage.clear_token()

	signed_in.emit()
	return SignInResult.SUCCESS
