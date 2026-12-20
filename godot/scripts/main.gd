class_name Main
extends Node
## Switches between sign-in, the games list and the selected game.


func _ready() -> void:
	var url: String = ProjectSettings.get_setting_with_override("supabase/url")
	var key: String = ProjectSettings.get_setting_with_override("supabase/publishable_key")
	var allow_http: bool = ProjectSettings.get_setting_with_override("supabase/allow_http")

	if url.begins_with("https://") or (allow_http and url.begins_with("http://")):
		var supabase := Supabase.new(url, key)
		add_child(supabase)
		supabase.auth.signed_in.connect(_on_signed_in.bind(supabase))
		await supabase.auth.restore_session()
		if not supabase.auth.session.is_empty():
			return
		$AuthScreen.auth = supabase.auth

	$AuthScreen.show()


func _on_signed_in(supabase: Supabase) -> void:
	$AuthScreen.hide()
	$GamesScreen.show()
	$GamesScreen.load_games(supabase.functions)


func _on_game_selected(game: Game) -> void:
	$GamesScreen.hide()
	$GameScreen.text = tr("GAMES_UNNAMED") if game.name.is_empty() else game.name
	$GameScreen.show()
