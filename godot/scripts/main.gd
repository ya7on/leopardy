class_name Main
extends Node
## Connects the sign-in screen to the configured Supabase project.


func _ready() -> void:
	var url: String = ProjectSettings.get_setting_with_override("supabase/url")
	var key: String = ProjectSettings.get_setting_with_override("supabase/publishable_key")
	var allow_http: bool = ProjectSettings.get_setting_with_override("supabase/allow_http")

	if url.begins_with("https://") or (allow_http and url.begins_with("http://")):
		var supabase := Supabase.new(url, key)
		add_child(supabase)
		$AuthScreen.auth = supabase.auth
