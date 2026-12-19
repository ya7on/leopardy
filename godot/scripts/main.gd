class_name Main
extends Node
## Connects the sign-in screen to the configured Supabase project.


func _ready() -> void:
	var config := ConfigFile.new()
	if config.load("res://supabase.cfg") != OK:
		return
	var url := str(config.get_value("supabase", "url", ""))
	var key := str(config.get_value("supabase", "publishable_key", ""))
	if not key.begins_with("sb_publishable_"):
		return
	if not url.begins_with("https://") and not url.begins_with("http://127.0.0.1:"):
		return

	var supabase := Supabase.new(url, key)
	add_child(supabase)
	$AuthScreen.auth = supabase.auth
