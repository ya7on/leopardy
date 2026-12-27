class_name SupabaseRealtime
extends Node
## This client uses one WebSocket to receive private messages from Supabase Broadcast.

## The client emits this signal each time the server accepts a join, also after reconnection.
signal subscribed(topic: String)
## After a subscription, the client emits this signal when it starts to reconnect.
signal disconnected
## The client emits this signal when it receives a broadcast with a string event name
## and a dictionary payload. The signal gives the topic, event name and data.
signal broadcast_received(topic: String, event: String, payload: Dictionary)

const HEARTBEAT_MS := 25000
const RETRY_MS := 5000

var _url: String
var _topics: Array[String]
var _socket: WebSocketPeer
var _connecting := false
var _subscribed := false
var _pending: Array[String] = []
var _retry_at := 0
var _heartbeat_at := 0


func _init(url: String, publishable_key: String) -> void:
	_url = url.replace("https://", "wss://").replace("http://", "ws://")
	_url += "/realtime/v1/websocket"
	_url += "?apikey=" + publishable_key.uri_encode() + "&vsn=1.0.0"


func _ready() -> void:
	set_process(false)


func _exit_tree() -> void:
	stop()


func _process(_delta: float) -> void:
	if Time.get_unix_time_from_system() >= Supabase.auth.session.expires_at:
		push_warning("[Realtime] Session expired")
		stop()
		return

	var now := Time.get_ticks_msec()
	if not _socket:
		if now >= _retry_at:
			_connect_socket()
		return

	_socket.poll()
	match _socket.get_ready_state():
		WebSocketPeer.STATE_CONNECTING:
			if now >= _heartbeat_at:
				_retry("Connection timed out")
		WebSocketPeer.STATE_OPEN:
			if _connecting:
				_connecting = false
				_join_topics()
			while _socket and _socket.get_available_packet_count() > 0:
				_receive(_socket.get_packet().get_string_from_utf8())
			if _socket and now >= _heartbeat_at:
				_heartbeat()
		_:
			_retry("Connection closed")


## A session with [code]expires_at[/code] and [code]access_token[/code] is necessary.
## Each topic must occur only one time in the list.
## If a socket is open, the client closes it. It tries to join each topic with the current session.
## The client emits [signal subscribed] for each topic after the server accepts the join.
## At the end of the session, the client stops.
func start(topics: Array[String]) -> void:
	stop()
	_topics = topics
	_retry_at = 0
	set_process(true)


## The client closes the socket and cancels the next scheduled connection.
func stop() -> void:
	set_process(false)
	_subscribed = false
	if _socket:
		_socket.close()
		_socket = null
	_pending.clear()


func _connect_socket() -> void:
	_socket = WebSocketPeer.new()
	if _socket.connect_to_url(_url) != OK:
		_retry("Connection failed")
		return
	_connecting = true
	_heartbeat_at = Time.get_ticks_msec() + HEARTBEAT_MS


func _retry(reason: String) -> void:
	print("[Realtime] ", reason, ". Reconnecting in 5 seconds")
	var was_subscribed := _subscribed
	stop()
	_retry_at = Time.get_ticks_msec() + RETRY_MS
	set_process(true)
	if was_subscribed:
		disconnected.emit()


func _join_topics() -> void:
	print("[Realtime] Connected")
	_heartbeat_at = Time.get_ticks_msec() + HEARTBEAT_MS
	var payload := {"config": {"private": true}, "access_token": Supabase.auth.session.access_token}
	for topic in _topics:
		if not _send("realtime:" + topic, "phx_join", payload):
			return


func _heartbeat() -> void:
	if not _pending.is_empty():
		_retry("No reply from server")
		return
	_send("phoenix", "heartbeat", {})
	_heartbeat_at = Time.get_ticks_msec() + HEARTBEAT_MS


func _send(topic: String, event: String, payload: Dictionary) -> bool:
	# The client uses the topic as the request ID.
	var message := {"topic": topic, "event": event, "payload": payload, "ref": topic}
	if _socket.send_text(JSON.stringify(message)) != OK:
		_retry("Failed to send " + event)
		return false
	_pending.append(topic)
	return true


func _receive(packet: String) -> void:
	var message: Variant = JSON.parse_string(packet)
	if not message is Dictionary or not message.get("payload") is Dictionary:
		return
	var topic: Variant = message.get("topic")
	if not topic is String:
		return
	var payload: Dictionary = message.payload
	match message.get("event"):
		"phx_reply":
			if topic not in _pending:
				return
			if payload.get("status") != "ok":
				push_warning("[Realtime] Request rejected for " + topic)
				stop()
				return
			_pending.erase(topic)
			if topic != "phoenix":
				var channel: String = topic.trim_prefix("realtime:")
				print("[Realtime] Subscribed ", channel)
				_subscribed = true
				subscribed.emit(channel)
		"broadcast":
			var name: Variant = payload.get("event")
			var data: Variant = payload.get("payload")
			if name is String and data is Dictionary:
				broadcast_received.emit(topic.trim_prefix("realtime:"), name, data)
		"phx_error", "phx_close":
			_retry("Channel closed")
		"system":
			if payload.get("status") == "error":
				push_warning("[Realtime] Channel error for " + topic)
				stop()
