class_name AuthScreen
extends VBoxContainer
## Submits credentials and displays the sign-in result.

var auth: SupabaseAuth

@onready var _email: LineEdit = $Email
@onready var _password: LineEdit = $Password
@onready var _login: Button = $LoginButton
@onready var _message: Label = $Message


func _submit() -> void:
	if _login.disabled:
		return

	_message.show()
	if not auth:
		_message.text = "AUTH_UNAVAILABLE"
		return
	var email := _email.text.strip_edges()
	if email.is_empty() or _password.text.is_empty():
		_message.text = "AUTH_REQUIRED"
		return

	_login.disabled = true
	_email.editable = false
	_password.editable = false
	_message.text = "AUTH_BUSY"
	var result := await auth.sign_in(email, _password.text)
	_password.clear()
	_login.disabled = false
	_email.editable = true
	_password.editable = true

	match result:
		SupabaseAuth.SignInResult.SUCCESS:
			_message.text = "AUTH_SUCCESS"
		SupabaseAuth.SignInResult.INVALID_CREDENTIALS:
			_message.text = "AUTH_INVALID"
		SupabaseAuth.SignInResult.FAILED:
			_message.text = "AUTH_FAILED"
