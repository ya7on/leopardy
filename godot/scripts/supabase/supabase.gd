class_name Supabase
extends Node
## Owns the Supabase client for one project.

var auth: SupabaseAuth


func _init(url: String, publishable_key: String) -> void:
	auth = SupabaseAuth.new(url, publishable_key)
	add_child(auth)
