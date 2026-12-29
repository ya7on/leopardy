extends Node
## This node sends Godot error reports to Sentry.

var _logger: SentryLogger
var _http: Http
var _url: String
var _reported: Dictionary[String, bool] = {}


class SentryLogger:
	extends Logger

	## The logger emits this signal when it receives an error from Godot.
	signal error_logged(code: String, rationale: String, frames: Array[Dictionary])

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
		if error_type == ERROR_TYPE_WARNING:
			return

		var frames: Array[Dictionary] = []
		for trace in script_backtraces:
			for i in trace.get_frame_count():
				var frame := {
					"filename": trace.get_frame_file(i).get_file(),
					"function": trace.get_frame_function(i),
					"lineno": trace.get_frame_line(i),
				}
				frames.append(frame)
		if frames.is_empty():
			frames.append({"filename": file.get_file(), "function": function, "lineno": line})
		frames.reverse()
		error_logged.emit(code, rationale, frames)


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


func _send_error(code: String, rationale: String, frames: Array[Dictionary]) -> void:
	var frame: Dictionary = frames.back()
	var key := "%s:%s" % [frame.filename, frame.lineno]
	if _reported.has(key):
		return
	_reported[key] = true

	var id := Crypto.new().generate_random_bytes(16)
	id[6] = (id[6] & 0x0f) | 0x40
	id[8] = (id[8] & 0x3f) | 0x80
	var message := code if rationale.is_empty() else rationale
	var event := {
		"event_id": id.hex_encode(),
		"timestamp": Time.get_unix_time_from_system(),
		"release": ProjectSettings.get_setting("application/config/version"),
		"platform": "other",
		"level": "error",
		"message": key if message.is_empty() else message,
		"extra": {"code": code, "rationale": rationale},
		"tags": {"platform": OS.get_name()},
		"stacktrace": {"frames": frames},
	}
	var envelope := [
		JSON.stringify({"event_id": event.event_id}),
		JSON.stringify({"type": "event"}),
		JSON.stringify(event),
	]
	var body := "\n".join(envelope) + "\n"
	var headers := PackedStringArray(["Content-Type: text/plain"])
	await _http.request(_url, HTTPClient.METHOD_POST, headers, body)
