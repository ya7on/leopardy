class_name AuthScreen
extends Control
## This screen restores a session or shows the sign-in form.

## The screen emits this signal after session recovery or password sign-in.
signal signed_in

@export_category("UI")
@export var email_input: LineEdit
@export var password_input: LineEdit
@export var remember_me: CheckBox
@export var login_button: Button

var _is_signing_in := false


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

	var email := email_input.text.strip_edges()
	if email.is_empty() or password_input.text.is_empty():
		UI.show_error("AUTH_REQUIRED")
		return

	_is_signing_in = true
	login_button.disabled = true
	email_input.editable = false
	password_input.editable = false
	remember_me.disabled = true
	UI.show_loading()
	var result := await Supabase.auth.sign_in(
		email, password_input.text, remember_me.button_pressed
	)
	UI.hide_loading()
	password_input.clear()
	login_button.disabled = false
	email_input.editable = true
	password_input.editable = true
	remember_me.disabled = false
	_is_signing_in = false

	match result:
		SupabaseAuth.SignInResult.INVALID_CREDENTIALS:
			UI.show_error("AUTH_INVALID")
		SupabaseAuth.SignInResult.FAILED:
			UI.show_error("AUTH_FAILED")
