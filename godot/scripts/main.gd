class_name Main
extends Node
## Switches from sign-in to the user's games.


func _ready() -> void:
	var url: String = ProjectSettings.get_setting_with_override("supabase/url")
	var key: String = ProjectSettings.get_setting_with_override("supabase/publishable_key")
	var allow_http: bool = ProjectSettings.get_setting_with_override("supabase/allow_http")

	if url.begins_with("https://") or (allow_http and url.begins_with("http://")):
		var supabase := Supabase.new(url, key)
		add_child(supabase)
		supabase.auth.signed_in.connect(_on_signed_in.bind(supabase))
		$AuthScreen.auth = supabase.auth


func _on_signed_in(supabase: Supabase) -> void:
	$AuthScreen.hide()
	$GamesScreen.show()
	$GamesScreen.load_games(supabase.functions)

	var result := await supabase.functions.invoke("get-me")
	if result.error != null:
		if OS.is_debug_build():
			print("get-me: ", JSON.stringify(result))
		return

	var me := GetMeResponse.new(result.data)
	if OS.is_debug_build():
		var fields := [result.status, me.id, me.roles, me.permissions]
		print("get-me: %d id=%s roles=%s permissions=%s" % fields)
