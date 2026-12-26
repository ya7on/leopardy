class_name AuthScreen
extends Control
## This screen restores a session or shows the sign-in form.

## The screen emits this signal after session recovery or sign-in.
signal signed_in

@export_category("UI")
@export var email_input: LineEdit
@export var password_input: LineEdit
@export var remember_me: CheckBox
@export var username_input: LineEdit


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
	var email := email_input.text.strip_edges()
	if email.is_empty() or password_input.text.is_empty():
		UI.show_error("AUTH_REQUIRED")
		return

	UI.show_loading()
	var result := await Supabase.auth.sign_in(
		email, password_input.text, remember_me.button_pressed
	)
	UI.hide_loading()
	password_input.clear()

	match result:
		SupabaseAuth.SignInResult.INVALID_CREDENTIALS:
			UI.show_error("AUTH_INVALID")
		SupabaseAuth.SignInResult.FAILED:
			UI.show_error("AUTH_FAILED")


func _submit_guest() -> void:
	var username := username_input.text.strip_edges()
	var pattern := RegEx.create_from_string("^[a-zA-Zа-яА-ЯёЁ0-9_]{1,24}$")
	if not pattern.search(username):
		UI.show_error("AUTH_USERNAME_INVALID")
		return

	UI.show_loading()
	var result := await Supabase.auth.sign_in_as_guest(username)
	UI.hide_loading()
	if result == SupabaseAuth.SignInResult.FAILED:
		UI.show_error("AUTH_FAILED")
	else:
		password_input.clear()
