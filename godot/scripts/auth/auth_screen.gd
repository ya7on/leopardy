class_name AuthScreen
extends Control
## This screen restores a session or shows the sign-in form.

## The screen emits this signal after session recovery or sign-in.
signal signed_in

@export_category("UI")
@export var email_input: LineEdit
@export var password_input: LineEdit
@export var remember_me: CheckBox
@export var login_button: Button
@export var guest_form: VBoxContainer
@export var username_input: LineEdit
@export var guest_button: Button

var _is_signing_in := false


func _ready() -> void:
	guest_form.visible = ProjectSettings.get_setting_with_override("supabase/guest_sign_in")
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

	_set_signing_in(true)
	var result := await Supabase.auth.sign_in(
		email, password_input.text, remember_me.button_pressed
	)
	password_input.clear()
	_set_signing_in(false)

	match result:
		SupabaseAuth.SignInResult.INVALID_CREDENTIALS:
			UI.show_error("AUTH_INVALID")
		SupabaseAuth.SignInResult.FAILED:
			UI.show_error("AUTH_FAILED")


func _submit_guest() -> void:
	if _is_signing_in:
		return

	var username := username_input.text.strip_edges()
	var pattern := RegEx.create_from_string("^[a-zA-Zа-яА-ЯёЁ0-9_]{1,24}$")
	if not pattern.search(username):
		UI.show_error("AUTH_USERNAME_INVALID")
		return

	_set_signing_in(true)
	var result := await Supabase.auth.sign_in_as_guest(username)
	_set_signing_in(false)
	if result == SupabaseAuth.SignInResult.FAILED:
		UI.show_error("AUTH_FAILED")
	else:
		password_input.clear()


func _set_signing_in(active: bool) -> void:
	_is_signing_in = active
	login_button.disabled = active
	guest_button.disabled = active
	email_input.editable = not active
	password_input.editable = not active
	username_input.editable = not active
	remember_me.disabled = active
	if active:
		UI.show_loading()
	else:
		UI.hide_loading()
