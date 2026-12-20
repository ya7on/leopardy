class_name DiceButton
extends TextureButton
## Displays the daily roll and counts down to the next UTC midnight.

const DAY_SECONDS := 86400

var _starts_at: int
var _next_roll_at: int
var _last_tick: int

@onready var _countdown: Label = $Countdown


func _ready() -> void:
	set_process(false)


func _process(_delta: float) -> void:
	var now := int(Time.get_unix_time_from_system())
	if now != _last_tick:
		_refresh(now)


## Stay hidden until the private player snapshot or a roll event arrives.
func configure(game: Game, state: GameState) -> void:
	if game.finished_at.is_empty():
		_starts_at = Time.get_unix_time_from_datetime_string(game.starts_at)
		state.roll_status_changed.connect(_on_roll_status_changed)


func _on_roll_status_changed(timestamp: int) -> void:
	if timestamp < 0:
		hide()
		set_process(false)
		return
	_next_roll_at = timestamp - timestamp % DAY_SECONDS + DAY_SECONDS if timestamp else 0
	_refresh(int(Time.get_unix_time_from_system()))


func _refresh(now: int) -> void:
	_last_tick = now
	visible = now >= _starts_at
	disabled = now < _next_roll_at
	mouse_default_cursor_shape = CURSOR_ARROW if disabled else CURSOR_POINTING_HAND
	set_process(not visible or disabled)
	_countdown.visible = disabled
	if disabled:
		var remaining := _next_roll_at - now
		@warning_ignore("integer_division")
		_countdown.text = (
			"%02d:%02d:%02d"
			% [
				remaining / 3600,
				remaining / 60 % 60,
				remaining % 60,
			]
		)
