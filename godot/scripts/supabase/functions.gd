class_name SupabaseFunctions
extends RefCounted
## This client calls Supabase Edge Functions.


## The result contains the data, error and HTTP status of the call.
func invoke(function_name: String, body: Dictionary = {}) -> Dictionary:
	return await Supabase.post("/functions/v1/" + function_name, body)
