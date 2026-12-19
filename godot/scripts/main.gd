class_name Main
extends Node
## Connects the sign-in screen to the configured Supabase project.


func _ready() -> void:
	var url: String = ProjectSettings.get_setting_with_override("supabase/url")
	var key: String = ProjectSettings.get_setting_with_override("supabase/publishable_key")
	if not key.begins_with("sb_publishable_"):
		return
	if not url.begins_with("https://") and not url.begins_with("http://127.0.0.1:"):
		return

	var supabase := Supabase.new(url, key)
	add_child(supabase)
	$AuthScreen.auth = supabase.auth
