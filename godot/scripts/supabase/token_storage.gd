class_name TokenStorage
extends RefCounted
## This class controls access to the refresh token on disk.

const TOKEN_PATH := "user://auth.token"


## If no token is available, the method returns an empty string.
static func load_token() -> String:
	if not FileAccess.file_exists(TOKEN_PATH):
		return ""
	return FileAccess.get_file_as_string(TOKEN_PATH)


## This method tries to save the refresh token. If it cannot save the token, it gives a warning.
static func save_token(token: String) -> void:
	var file := FileAccess.open(TOKEN_PATH, FileAccess.WRITE)
	if not file or not file.store_string(token):
		push_warning("Could not save the refresh token.")


## If there is a saved token, this method tries to remove it.
## If it cannot remove the token, it gives a warning.
static func clear_token() -> void:
	if FileAccess.file_exists(TOKEN_PATH) and DirAccess.remove_absolute(TOKEN_PATH) != OK:
		push_warning("Could not remove the refresh token.")
