class_name Main
extends Node
## Switches between sign-in, the games list and the selected game.

var _supabase: Supabase


func _ready() -> void:
	var url: String = ProjectSettings.get_setting_with_override("supabase/url")
	var key: String = ProjectSettings.get_setting_with_override("supabase/publishable_key")
	var allow_http: bool = ProjectSettings.get_setting_with_override("supabase/allow_http")

	if url.begins_with("https://") or (allow_http and url.begins_with("http://")):
		_supabase = Supabase.new(url, key)
		add_child(_supabase)
		_supabase.auth.signed_in.connect(_on_signed_in)
		$GameScreen.tree_exiting.connect(_supabase.realtime.stop)
		if await _supabase.auth.restore_session():
			return
		$AuthScreen.auth = _supabase.auth

	$AuthScreen.show()


func _on_signed_in() -> void:
	$AuthScreen.hide()
	$GamesScreen.show()
	$GamesScreen.load_games(_supabase.functions)


func _on_game_selected(game: Game, board: GetBoardResponse) -> void:
	$GamesScreen.hide()
	var user_topic: String = "user:" + _supabase.auth.session.user.id
	var state := GameState.new(game.id, _supabase.functions, user_topic)
	$GameScreen.show_board(game, board, state)
	_supabase.realtime.subscribed.connect(state.on_subscribed)
	_supabase.realtime.broadcast_received.connect(state.on_broadcast_received)
	_supabase.realtime.start(["game:" + game.id, user_topic])
