class_name TokenStorage
extends RefCounted
## This class saves the refresh token for the next sign-in.

const TOKEN_PATH := "user://auth.token"


## If no token is available, the method returns an empty string.
static func load_token() -> String:
	if not FileAccess.file_exists(TOKEN_PATH):
		return ""
	return FileAccess.get_file_as_string(TOKEN_PATH)


## After sign-in or token rotation, the method saves the new token.
static func save_token(token: String) -> void:
	var file := FileAccess.open(TOKEN_PATH, FileAccess.WRITE)
	if not file or not file.store_string(token):
		push_warning("Could not save the refresh token.")


## If a saved token exists, the method removes it.
static func clear_token() -> void:
	if FileAccess.file_exists(TOKEN_PATH) and DirAccess.remove_absolute(TOKEN_PATH) != OK:
		push_warning("Could not remove the refresh token.")
