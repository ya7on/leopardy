class_name Supabase
extends Node
## Owns the Supabase client for one project.

var auth: SupabaseAuth
var functions: SupabaseFunctions


func _init(url: String, publishable_key: String) -> void:
	var http := SupabaseHttp.new(url, publishable_key)
	add_child(http)
	auth = SupabaseAuth.new(http)
	functions = SupabaseFunctions.new(http, auth)
