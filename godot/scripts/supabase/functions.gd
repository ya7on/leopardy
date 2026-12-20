class_name SupabaseFunctions
extends RefCounted
## Invokes Supabase Edge Functions with the current session.

var _supabase: Supabase


func _init(supabase: Supabase) -> void:
	_supabase = supabase


## Returns data, error and status for the signed-in user's request.
func invoke(function_name: String) -> Dictionary:
	return await _supabase.post("/functions/v1/" + function_name, {}, true)
