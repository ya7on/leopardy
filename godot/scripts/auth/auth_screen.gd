class_name AuthScreen
extends Control
## Restores the session or prompts the user to sign in.

## Emitted with the authenticated client for loading the games list.
signal signed_in(functions: SupabaseFunctions)

var _auth: SupabaseAuth
var _is_signing_in := false

@onready var _email: LineEdit = %Email
@onready var _password: LineEdit = %Password
@onready var _remember: CheckBox = %RememberMe
@onready var _login: Button = %LoginButton


func _ready() -> void:
	var url: String = ProjectSettings.get_setting_with_override("supabase/url")
	var key: String = ProjectSettings.get_setting_with_override("supabase/publishable_key")
	var allow_http: bool = ProjectSettings.get_setting_with_override("supabase/allow_http")

	if url.begins_with("https://") or (allow_http and url.begins_with("http://")):
		var supabase := Supabase.new(url, key)
		add_child(supabase)
		_auth = supabase.auth
		_auth.signed_in.connect(func() -> void: signed_in.emit(supabase.functions))


## Restores the saved session or shows the sign-in form.
func open() -> void:
	if _auth and await _auth.restore_session():
		return
	show()


## Hides the form and keeps the current session active.
func close() -> void:
	hide()


func _on_resized() -> void:
	var margin := maxf(0.0, (size.x - 500.0) / 2.0)
	$Scroll.offset_left = margin
	$Scroll.offset_right = -margin


func _submit() -> void:
	if _is_signing_in:
		return

	if not _auth:
		UI.show_error("AUTH_UNAVAILABLE")
		return
	var email := _email.text.strip_edges()
	if email.is_empty() or _password.text.is_empty():
		UI.show_error("AUTH_REQUIRED")
		return

	_is_signing_in = true
	_login.disabled = true
	_email.editable = false
	_password.editable = false
	_remember.disabled = true
	UI.show_loading()
	var result := await _auth.sign_in(email, _password.text, _remember.button_pressed)
	UI.hide_loading()
	_password.clear()
	_login.disabled = false
	_email.editable = true
	_password.editable = true
	_remember.disabled = false
	_is_signing_in = false

	match result:
		SupabaseAuth.SignInResult.INVALID_CREDENTIALS:
			UI.show_error("AUTH_INVALID")
		SupabaseAuth.SignInResult.FAILED:
			UI.show_error("AUTH_FAILED")
