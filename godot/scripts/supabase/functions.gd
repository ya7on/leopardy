class_name SupabaseFunctions
extends RefCounted
## Invokes Supabase Edge Functions.


## Returns the function's data, error and HTTP status.
func invoke(function_name: String, body: Dictionary = {}) -> Dictionary:
	return await Supabase.post("/functions/v1/" + function_name, body)
