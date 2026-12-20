class_name AuthScreen
extends VBoxContainer
## Submits credentials and displays sign-in errors.

var _auth: SupabaseAuth

@onready var _email: LineEdit = $Email
@onready var _password: LineEdit = $Password
@onready var _remember: CheckBox = $RememberMe
@onready var _login: Button = $LoginButton
@onready var _message: Label = $Message


## Try a remembered session before enabling the sign-in form.
func start(auth: SupabaseAuth) -> void:
	_auth = auth
	_set_busy(true)
	await _auth.restore_session()
	_set_busy(false)
	_message.hide()


func _submit() -> void:
	if _login.disabled:
		return

	_message.show()
	if not _auth:
		_message.text = "AUTH_UNAVAILABLE"
		return
	var email := _email.text.strip_edges()
	if email.is_empty() or _password.text.is_empty():
		_message.text = "AUTH_REQUIRED"
		return

	_set_busy(true)
	var result := await _auth.sign_in(email, _password.text, _remember.button_pressed)
	_password.clear()
	_set_busy(false)

	match result:
		SupabaseAuth.SignInResult.INVALID_CREDENTIALS:
			_message.text = "AUTH_INVALID"
		SupabaseAuth.SignInResult.FAILED:
			_message.text = "AUTH_FAILED"


func _set_busy(busy: bool) -> void:
	_login.disabled = busy
	_email.editable = not busy
	_password.editable = not busy
	_remember.disabled = busy
	if busy:
		_message.text = "AUTH_BUSY"
		_message.show()
