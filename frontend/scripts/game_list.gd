class_name GameList
extends Control
## Displays the current player's games in server order.

var _bridge: JavaScriptObject
var _callback: JavaScriptObject

@onready var _logout: Button = %Logout
@onready var _logout_error: Label = %LogoutError
@onready var _message: Label = %Message
@onready var _retry: Button = %Retry
@onready var _scroll: ScrollContainer = %Scroll
@onready var _rows: VBoxContainer = %Rows


func _ready() -> void:
	if OS.has_feature("web"):
		_bridge = JavaScriptBridge.get_interface("leopardyAuth")
		_callback = JavaScriptBridge.create_callback(_on_games_loaded)


## Refreshes the list after sign-in or session restoration.
func show_games(logout_failed: bool) -> void:
	show()
	_logout.disabled = false
	_logout.text = "Выйти"
	_logout_error.visible = logout_failed
	_load_games()


func _load_games() -> void:
	_scroll.hide()
	_scroll.scroll_vertical = 0
	_retry.hide()
	_message.text = "Загружаем игры…"
	_message.show()
	for row in _rows.get_children():
		row.queue_free()
	_bridge.loadGames(_callback)


func _on_games_loaded(args: Array) -> void:
	match args[0]:
		"denied":
			_message.text = "Нет доступа к играм."
		"failed":
			_message.text = "Не удалось загрузить игры."
			_retry.show()
		"ready":
			var names: Array = JSON.parse_string(args[1])
			if names.is_empty():
				_message.text = "У тебя пока нет игр."
				return
			for game_name in names:
				var row := Label.new()
				row.text = game_name if game_name else "Игра без названия"
				row.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
				_rows.add_child(row)
			_message.hide()
			_scroll.show()


func _on_logout_pressed() -> void:
	_logout.disabled = true
	_logout.text = "Выходим…"
	_logout_error.hide()
	_retry.hide()
	_bridge.signOut()
