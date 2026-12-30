extends Node
## This node sends Godot errors and warnings to Sentry.

const REPORT_INTERVAL_MS := 60000
const FATAL_TIMEOUT_SECONDS := 2.0

var _logger: SentryLogger
var _http: Http
var _url: String
var _next_report_at: Dictionary[Array, int] = {}
var _cleanup_at := 0


class SentryLogger:
	extends Logger

	## The logger emits this signal when it receives an error or a warning from Godot.
	signal error_logged(error_type: int, code: String, rationale: String, frames: Array[Dictionary])

	func _log_error(
		function: String,
		file: String,
		line: int,
		code: String,
		rationale: String,
		_editor_notify: bool,
		error_type: int,
		script_backtraces: Array[ScriptBacktrace]
	) -> void:
		var frames := get_frames(script_backtraces)
		if frames.is_empty():
			frames.append(_make_frame(file, function, line))
		error_logged.emit(error_type, code, rationale, frames)

	## The first frame in the list is the oldest frame in the call stack.
	func get_frames(script_backtraces: Array[ScriptBacktrace]) -> Array[Dictionary]:
		var frames: Array[Dictionary] = []
		for trace in script_backtraces:
			for i in trace.get_frame_count():
				var frame := _make_frame(
					trace.get_frame_file(i), trace.get_frame_function(i), trace.get_frame_line(i)
				)
				frames.append(frame)
		frames.reverse()
		return frames

	func _make_frame(file: String, function: String, line: int) -> Dictionary:
		return {
			"filename": file,
			"function": function,
			"lineno": line,
			"in_app": file.begins_with("res://"),
		}


func _ready() -> void:
	_url = ProjectSettings.get_setting_with_override("sentry/url")
	if _url.is_empty():
		return

	_http = Http.new()
	add_child(_http)
	_logger = SentryLogger.new()
	_logger.error_logged.connect(_send_error, CONNECT_DEFERRED)
	OS.add_logger(_logger)


func _exit_tree() -> void:
	if _logger:
		OS.remove_logger(_logger)


## The client waits a maximum of 2 seconds for the response.
func fatal(message: String) -> void:
	if not _logger:
		return

	var frames := _logger.get_frames(Engine.capture_script_backtraces())
	await _send_report("fatal", message, "", frames, FATAL_TIMEOUT_SECONDS)


func _send_error(
	error_type: int, code: String, rationale: String, frames: Array[Dictionary]
) -> void:
	var frame: Dictionary = frames.back()
	var key := [error_type, frame.filename, frame.lineno, code, rationale]
	var now := Time.get_ticks_msec()
	if now < _next_report_at.get(key, 0):
		return
	if now >= _cleanup_at:
		for previous in _next_report_at.keys():
			if now >= _next_report_at[previous]:
				_next_report_at.erase(previous)
		_cleanup_at = now + REPORT_INTERVAL_MS
	_next_report_at[key] = now + REPORT_INTERVAL_MS

	var level := "warning" if error_type == Logger.ERROR_TYPE_WARNING else "error"
	await _send_report(level, code, rationale, frames)


func _send_report(
	level: String,
	code: String,
	rationale: String,
	frames: Array[Dictionary],
	timeout_seconds: float = Http.DEFAULT_TIMEOUT_SECONDS
) -> void:
	var id := Crypto.new().generate_random_bytes(16)
	id[6] = (id[6] & 0x0f) | 0x40
	id[8] = (id[8] & 0x3f) | 0x80
	var message := code if rationale.is_empty() else rationale
	if message.is_empty() and not frames.is_empty():
		var frame: Dictionary = frames.back()
		message = "%s:%s" % [frame.filename, frame.lineno]
	var event := {
		"event_id": id.hex_encode(),
		"timestamp": Time.get_unix_time_from_system(),
		"release": ProjectSettings.get_setting("application/config/version"),
		"platform": "other",
		"level": level,
		"message": message,
		"extra": {"code": code, "rationale": rationale},
		"tags": {"platform": OS.get_name()},
	}
	if not frames.is_empty():
		event["stacktrace"] = {"frames": frames}
	var envelope := [
		JSON.stringify({"event_id": event.event_id}),
		JSON.stringify({"type": "event"}),
		JSON.stringify(event),
	]
	var body := "\n".join(envelope) + "\n"
	var headers := PackedStringArray(["Content-Type: text/plain"])
	await _http.request(_url, HTTPClient.METHOD_POST, headers, body, timeout_seconds)
