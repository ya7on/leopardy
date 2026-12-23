class_name AuthScreen
extends Control
## This screen restores a session or shows the sign-in form.

## The screen emits this signal after session recovery or password sign-in.
signal signed_in

var _is_signing_in := false

@onready var _email: LineEdit = %Email
@onready var _password: LineEdit = %Password
@onready var _remember: CheckBox = %RememberMe
@onready var _login: Button = %LoginButton


func _ready() -> void:
	if Supabase.auth:
		Supabase.auth.signed_in.connect(signed_in.emit)


## If [code]Supabase.auth[/code] is not available, this method has no effect.
## If [code]restore_session()[/code] returns [code]false[/code], the screen shows the sign-in form.
func open() -> void:
	if not Supabase.auth:
		return
	if not await Supabase.auth.restore_session():
		show()


## The screen hides the form. The session stays active.
func close() -> void:
	hide()


func _submit() -> void:
	if _is_signing_in:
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
	var result := await Supabase.auth.sign_in(email, _password.text, _remember.button_pressed)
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
