class_name Main
extends Node
## Connects the sign-in screen to the configured Supabase project.


func _ready() -> void:
	var url: String = ProjectSettings.get_setting_with_override("supabase/url")
	var key: String = ProjectSettings.get_setting_with_override("supabase/publishable_key")
	var allow_http: bool = ProjectSettings.get_setting_with_override("supabase/allow_http")
	if not key.begins_with("sb_publishable_"):
		return
	if not url.begins_with("https://") and not (allow_http and url.begins_with("http://")):
		return

	var supabase := Supabase.new(url, key)
	add_child(supabase)
	$AuthScreen.auth = supabase.auth
