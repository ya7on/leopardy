class_name AuthPanel
extends VBoxContainer
## Sends sign-in requests to the web client and displays its session state.

const ERRORS := {
	"incomplete": "Вход не завершён. Попробуй ещё раз.",
	"missing_verifier": "Начни вход заново в том же браузере.",
	"exchange": "Не удалось получить сессию. Войди ещё раз.",
	"telegram": "Не удалось открыть Telegram.",
	"credentials": "Неверная почта или пароль.",
	"password": "Не удалось войти. Попробуй ещё раз.",
	"logout": "Не удалось выйти. Попробуй ещё раз.",
}

var _bridge: JavaScriptObject
var _callback: JavaScriptObject

@onready var _form: VBoxContainer = %Form
@onready var _email: LineEdit = %Email
@onready var _password: LineEdit = %Password
@onready var _login: Button = %Login
@onready var _telegram: Button = %Telegram
@onready var _message: Label = %Message
@onready var _problem: Label = %Problem
@onready var _logout: Button = %Logout
@onready var _retry: Button = %Retry


func _ready() -> void:
	if not OS.has_feature("web"):
		_message.text = "Вход доступен в браузере."
		return
	_bridge = JavaScriptBridge.get_interface("leopardyAuth")
	if not _bridge:
		_message.text = "Не удалось загрузить вход. Обнови страницу."
		return
	_callback = JavaScriptBridge.create_callback(_on_auth_changed)
	_bridge.startAuth(_callback)


func _exit_tree() -> void:
	if _bridge:
		_bridge.stopAuth()


func _on_auth_changed(args: Array) -> void:
	var state: String = args[0]
	var email: String = args[1]
	var error: String = args[2]
	_form.visible = state == "signed_out"
	_logout.visible = state == "signed_in"
	_retry.visible = state == "restore_failed"
	_message.visible = not _form.visible
	_problem.visible = not error.is_empty()
	_problem.text = ERRORS.get(error, "")
	_password.clear()
	_set_busy(false)

	match state:
		"signed_in":
			_email.clear()
			_message.text = "Вы вошли в систему"
			if not email.is_empty():
				_message.text += "\n" + email
		"restore_failed":
			_message.text = "Не удалось восстановить сессию."
		"unavailable":
			_message.text = "Для входа нужно настроить Supabase."


func _set_busy(busy: bool) -> void:
	_email.editable = not busy
	_password.editable = not busy
	_login.disabled = busy
	_telegram.disabled = busy
	_retry.disabled = busy
	_logout.disabled = busy
	if busy:
		_problem.hide()
	else:
		_login.text = "Войти"
		_telegram.text = "Войти через Telegram"
		_logout.text = "Выйти"


func _on_login_pressed() -> void:
	if _login.disabled:
		return
	var email := _email.text.strip_edges()
	if not email.contains("@") or _password.text.is_empty():
		_problem.text = "Введи почту и пароль."
		_problem.show()
		return
	_set_busy(true)
	_login.text = "Входим…"
	_bridge.signIn(email, _password.text)
	_password.clear()


func _on_email_submitted(_text: String) -> void:
	_password.grab_focus()


func _on_password_submitted(_text: String) -> void:
	_on_login_pressed()


func _on_telegram_pressed() -> void:
	_set_busy(true)
	_telegram.text = "Переходим в Telegram…"
	_bridge.telegram()


func _on_logout_pressed() -> void:
	_set_busy(true)
	_logout.text = "Выходим…"
	_bridge.signOut()


func _on_retry_pressed() -> void:
	_set_busy(true)
	_message.text = "Проверяем сессию…"
	_bridge.restore()
