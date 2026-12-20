class_name SupabaseFunctions
extends RefCounted
## Invokes Supabase Edge Functions.

var _supabase: Supabase


func _init(supabase: Supabase) -> void:
	_supabase = supabase


## Returns the function's data, error and HTTP status.
func invoke(function_name: String, body: Dictionary = {}) -> Dictionary:
	return await _supabase.post("/functions/v1/" + function_name, body)
